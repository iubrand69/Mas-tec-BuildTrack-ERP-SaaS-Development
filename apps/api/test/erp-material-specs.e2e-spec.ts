import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { CLIENT_MATERIAL_STAGES } from '@buildtrack/shared';

describe('MasTec ERP Client Material Selection & Specification Builder (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = String(Date.now()).slice(-6);
  let tokenA = '';
  let tokenB = '';
  let projectId = '';
  let siteId = '';
  let customerId = '';
  let materialId = '';
  let catalogId = '';
  let scheduleId = '';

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

  it('1. Registers tenant, verifies all 12 construction stages & client privacy in meta, and manages reusable Brand Catalogue', async () => {
    expect(CLIENT_MATERIAL_STAGES.length).toBe(12);

    const regA = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyCode: `SPEC${suffix}`,
        companyName: `MasTec Specs ${suffix}`,
        stateCode: '29',
        adminFullName: 'Spec Admin',
        adminEmail: `spec-a-${suffix}@test.local`,
        adminPassword: 'Password@123',
      })
      .expect(201);
    tokenA = regA.body.accessToken;

    const regB = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyCode: `OTSP${suffix}`,
        companyName: `Other Spec Co ${suffix}`,
        stateCode: '29',
        adminFullName: 'Other Spec Admin',
        adminEmail: `spec-b-${suffix}@test.local`,
        adminPassword: 'Password@123',
      })
      .expect(201);
    tokenB = regB.body.accessToken;

    const cust = await request(app.getHttpServer())
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ code: `CUST-${suffix}`, name: 'Shireen Client', phone: '9845012345', siteAddress: 'MG Road, Bengaluru' })
      .expect(201);
    customerId = cust.body.id;

    const prj = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ code: `SP-${suffix}`, name: 'Villa Renovation & Construction', customerId })
      .expect(201);
    projectId = prj.body.id;

    const site = await request(app.getHttpServer())
      .post('/api/v1/sites')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ projectId, code: `SS-${suffix}`, name: 'Main Site' })
      .expect(201);
    siteId = site.body.id;

    const mat = await request(app.getHttpServer())
      .post('/api/v1/procurement/materials')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ sku: `OPC-${suffix}`, name: 'OPC 53 Grade Cement', category: 'Cement', uom: 'BAG', standardRate: 410 })
      .expect(201);
    materialId = mat.body.id;

    // Verify /meta returns 12 stages and intentionally OMITS standardRate/purchase prices
    const metaRes = await request(app.getHttpServer())
      .get('/api/v1/material-specs/meta')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(metaRes.body.stages.length).toBe(12);
    const matchedMat = metaRes.body.materials.find((m: any) => m.id === materialId);
    expect(matchedMat).toBeTruthy();
    expect(matchedMat.standardRate).toBeUndefined();

    // Add item to reusable Brand Catalogue
    const cat = await request(app.getHttpServer())
      .post('/api/v1/material-specs/catalog')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        stageCode: 'RCC_STRUCTURAL',
        materialCategory: 'RCC Structural',
        materialName: 'Cement',
        brandName: 'UltraTech',
        grade: 'OPC 53 Grade',
        specification: 'IS 12269 Structural Concrete',
        materialId,
      })
      .expect(201);
    catalogId = cat.body.id;
  });

  it('2. Creates manual schedule with alternatives, preserves approved revision snapshots, generates PDF & keeps stock/accounting untouched', async () => {
    const beforePrCount = await prisma.purchaseRequisition.count({ where: { projectId } });
    const beforeStockCount = await prisma.stockMovement.count({ where: { projectId } });

    const created = await request(app.getHttpServer())
      .post('/api/v1/material-specs/schedules')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Foundation to Finishing Specification',
        projectId,
        siteId,
        customerId,
        clientName: 'Shireen Client',
        siteAddress: 'MG Road, Bengaluru',
        contractorSignedBy: 'Chief Engineer',
        items: [
          {
            stageCode: 'RCC_STRUCTURAL',
            stageTitle: 'Stage 2 – RCC & Structural Work',
            stageOrder: 2,
            materialCategory: 'RCC Structural',
            materialName: 'Cement',
            brandName: 'UltraTech',
            grade: 'OPC 53',
            applicationArea: 'Foundation & Slabs',
            floorName: 'Ground Floor',
            catalogId,
            materialId,
          },
          {
            stageCode: 'FLOORING_TILING',
            stageTitle: 'Stage 6 – Flooring & Tiling',
            stageOrder: 6,
            materialCategory: 'Flooring & Tiling',
            materialName: 'Vitrified tiles',
            brandName: 'Kajaria',
            size: '600 x 1200 mm',
            finish: 'Glossy',
            applicationArea: 'Living & Bedrooms',
          },
          {
            stageCode: 'FLOORING_TILING',
            stageTitle: 'Stage 6 – Flooring & Tiling',
            stageOrder: 6,
            materialCategory: 'Flooring & Tiling',
            materialName: 'Vitrified tiles',
            brandName: 'Somany (Alt Option)',
            size: '600 x 1200 mm',
            isAlternative: true,
            optionStatus: 'ALTERNATIVE',
          },
        ],
      })
      .expect(201);
    scheduleId = created.body.id;
    expect(created.body.status).toBe('DRAFT');
    expect(created.body.revisionNumber).toBe(1);
    expect(created.body.items.length).toBe(3);

    // Submit & Record Client Approval -> V1 APPROVED
    await request(app.getHttpServer())
      .post(`/api/v1/material-specs/schedules/${scheduleId}/submit`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);

    const approved = await request(app.getHttpServer())
      .post(`/api/v1/material-specs/schedules/${scheduleId}/client-decision`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        decision: 'APPROVED',
        clientSignedBy: 'Shireen Client',
        clientComments: 'Approved all primary selections',
      })
      .expect(201);
    expect(approved.body.status).toBe('APPROVED');

    // Editing an APPROVED schedule creates Revision V2 & resets status to PENDING_APPROVAL without losing V1 snapshot
    const revised = await request(app.getHttpServer())
      .patch(`/api/v1/material-specs/schedules/${scheduleId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        changeReason: 'Upgraded TMT steel & floor brand per client request',
        items: created.body.items.map((it: any) => ({
          ...it,
          brandName: it.materialName === 'Vitrified tiles' && !it.isAlternative ? 'Kajaria Eternity' : it.brandName,
        })),
      })
      .expect(200);
    expect(revised.body.revisionNumber).toBe(2);
    expect(revised.body.status).toBe('PENDING_APPROVAL');
    expect(revised.body.revisions.length).toBe(2);

    // Read-only stock & BOQ check
    const chk = await request(app.getHttpServer())
      .get(`/api/v1/material-specs/schedules/${scheduleId}/stock-boq-check`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(chk.body.lines.length).toBe(3);

    // Verify ZERO purchase requisitions or stock movements created by selection/check
    const afterPrCount = await prisma.purchaseRequisition.count({ where: { projectId } });
    const afterStockCount = await prisma.stockMovement.count({ where: { projectId } });
    expect(afterPrCount).toBe(beforePrCount);
    expect(afterStockCount).toBe(beforeStockCount);

    // Dashboard KPIs
    const dash = await request(app.getHttpServer())
      .get('/api/v1/material-specs/dashboard')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(dash.body.pendingApprovalCount).toBeGreaterThanOrEqual(1);

    // Client PDF download
    const pdfRes = await request(app.getHttpServer())
      .get(`/api/v1/material-specs/schedules/${scheduleId}/pdf`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');

    // Tenant isolation check
    await request(app.getHttpServer())
      .get(`/api/v1/material-specs/schedules/${scheduleId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);
  });
});
