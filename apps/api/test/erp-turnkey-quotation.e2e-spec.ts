import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  buildDefaultTurnkeyScopeMatrix,
  TURNKEY_DEFAULT_EXCLUSIONS,
  TURNKEY_DEFAULT_MILESTONES,
  TURNKEY_SCOPE_STAGES,
} from '@buildtrack/shared';

describe('MasTec ERP Complete Turnkey Per Sq. Ft. Quotation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = String(Date.now()).slice(-6);
  let tokenA = '';
  let customerId = '';
  let matSpecId = '';
  let turnkeyQuoteId = '';
  let approvalToken = '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  it('1. Validates 12-stage catalog, creates Turnkey Quotation (3500 SqFt x Rs 2000 = Rs 70,00,000), rejects bad milestone %, attaches Material Spec Schedule & strips internal costing for client view', async () => {
    expect(TURNKEY_SCOPE_STAGES.length).toBe(12);
    expect(TURNKEY_DEFAULT_MILESTONES.reduce((s, m) => s + m.percent, 0)).toBe(100);

    const regA = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyCode: `TKY${suffix}`,
        companyName: `MasTec Turnkey ${suffix}`,
        stateCode: '29',
        adminFullName: 'Turnkey Admin',
        adminEmail: `tky-${suffix}@test.local`,
        adminPassword: 'Password@123',
      })
      .expect(201);
    tokenA = regA.body.accessToken;

    const cust = await request(app.getHttpServer())
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ code: `TC-${suffix}`, name: 'Turnkey Villa Client', phone: '9845000011', siteAddress: 'Indiranagar, Bengaluru' })
      .expect(201);
    customerId = cust.body.id;

    // Prepare linked Client Material Selection Schedule
    const spec = await request(app.getHttpServer())
      .post('/api/v1/material-specs/schedules')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Villa Turnkey Approved Materials',
        customerId,
        clientName: 'Turnkey Villa Client',
        items: [
          {
            stageCode: 'RCC_STRUCTURAL',
            stageTitle: 'Stage 2 – RCC & Structural Work',
            stageOrder: 2,
            materialCategory: 'RCC Structural',
            materialName: 'Cement',
            brandName: 'UltraTech',
            grade: 'OPC 53',
            applicationArea: 'Structural Frame',
          },
        ],
      })
      .expect(201);
    matSpecId = spec.body.id;

    const basePayload = {
      docMode: 'QUOTATION',
      division: 'NEW_CONSTRUCTION',
      pricingFormat: 'TURNKEY_SQFT',
      isTurnkeyPackage: true,
      quotationDate: '2026-12-20',
      customerId,
      projectName: 'Shireen Turnkey Villa G+1',
      taxMode: 'EXCLUSIVE',
      gstRate: 0,
      materialSpecScheduleId: matSpecId,
      turnkeyPackage: {
        chargeableAreaSqFt: 3500,
        ratePerSqFt: 2000,
        approvedAdditionalWork: 250000,
        buildingType: 'Residential G+1',
        numberOfFloors: 2,
        floorAreas: [
          { floor: 'Ground Floor', areaSqFt: 1850 },
          { floor: 'First Floor', areaSqFt: 1650 },
        ],
        projectDuration: '12 Months',
        warrantyPeriod: '10 Years Structural',
        defectLiabilityTerms: '12 Months DLP',
        scopeMatrix: buildDefaultTurnkeyScopeMatrix(),
        exclusionsMatrix: TURNKEY_DEFAULT_EXCLUSIONS.map((itemName) => ({
          itemName,
          status: 'EXCLUDED',
          notes: '',
        })),
        internalBreakdown: {
          materialCost: 3000000,
          labourCost: 1500000,
          electricalCost: 350000,
          plumbingCost: 350000,
          flooringCost: 450000,
          doorsWindowsCost: 300000,
          finishingCost: 250000,
          contractorPayments: 150000,
          otherExpenses: 100000,
        },
      },
      items: [
        {
          workCategory: 'Turnkey Construction',
          description: 'Complete Turnkey Construction (3,500 Sq. Ft. x Rs. 2,000/sq.ft)',
          unit: 'Sq. Ft.',
          quantity: 3500,
          unitRate: 2000,
        },
        {
          workCategory: 'Approved Additional Work',
          description: 'Compound Wall & Underground Sump',
          unit: 'Job',
          quantity: 1,
          unitRate: 250000,
        },
      ],
    };

    // Invalid milestone sum (80% != 100%) must fail validation
    await request(app.getHttpServer())
      .post('/api/v1/quotations')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        ...basePayload,
        paymentSchedule: [{ milestone: 'Booking', percent: 80 }],
      })
      .expect(400);

    // Valid 100% Turnkey Quotation succeeds
    const created = await request(app.getHttpServer())
      .post('/api/v1/quotations')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        ...basePayload,
        paymentSchedule: TURNKEY_DEFAULT_MILESTONES,
      })
      .expect(201);

    turnkeyQuoteId = created.body.id;
    approvalToken = created.body.approvalToken;
    expect(created.body.isTurnkeyPackage).toBe(true);
    expect(Number(created.body.subtotal)).toBe(7250000); // 70,00,000 + 2,50,000
    expect(Number(created.body.grandTotal)).toBe(7250000);
    expect(Number(created.body.estimatedTotalCost)).toBe(6450000);
    expect(Number(created.body.expectedProfitAmount)).toBe(800000);
    expect(created.body.materialSpecSchedule?.id).toBe(matSpecId);

    // Public client view MUST hide internalBreakdown, estimatedTotalCost & profit!
    const pubRes = await request(app.getHttpServer())
      .get(`/api/v1/public/quotations/${approvalToken}`)
      .expect(200);
    expect(pubRes.body.expectedProfitAmount).toBeUndefined();
    expect(pubRes.body.turnkeyPackage?.internalBreakdown).toBeUndefined();

    // Generate Turnkey PDF with Material Selection Appendix A
    const pdfRes = await request(app.getHttpServer())
      .get(`/api/v1/quotations/${turnkeyQuoteId}/pdf?format=TURNKEY_SQFT`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');

    // Client Accepts -> Convert to Construction Project & auto-link Material Schedule!
    await request(app.getHttpServer())
      .post(`/api/v1/quotations/${turnkeyQuoteId}/decide`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ decision: 'ACCEPTED', customerName: 'Turnkey Villa Client' })
      .expect(201);

    const conv = await request(app.getHttpServer())
      .post(`/api/v1/quotations/${turnkeyQuoteId}/convert`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);
    expect(conv.body.project.id).toBeTruthy();

    const linkedSpec = await prisma.clientMaterialSchedule.findUnique({ where: { id: matSpecId } });
    expect(linkedSpec?.projectId).toBe(conv.body.project.id);
  });
});
