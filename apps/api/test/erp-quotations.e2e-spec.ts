import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('MasTec ERP Advanced Estimation & Quotation Builder (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = `Q${Date.now().toString().slice(-6)}`;
  let adminToken = '';
  let salespersonToken = '';
  let estimatorToken = '';
  let handymanQuoteId = '';
  let handymanToken = '';
  let renovationQuoteId = '';
  let constructionQuoteId = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: false,
      }),
    );
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('1. Registers tenant with custom quotationPrefix/defaultGstRate, Estimator & Salesperson roles', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyName: `MasTec Quotes ${suffix}`,
        companyCode: `QT${suffix}`,
        stateCode: '27',
        adminFullName: 'Owner Admin',
        adminEmail: `qowner.${suffix}@test.erp`,
        adminPassword: 'Password123!',
      })
      .expect(201);
    adminToken = reg.body.accessToken;

    await request(app.getHttpServer())
      .patch('/api/v1/company/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        quotationPrefix: 'QBX',
        defaultGstRate: 12,
        gstin: '27AAACM9999B1Z5',
      })
      .expect(200);

    const roles = (
      await request(app.getHttpServer())
        .get('/api/v1/company/roles')
        .set('Authorization', `Bearer ${adminToken}`)
    ).body;
    const estRole = roles.find((r: any) => r.name === 'ESTIMATOR');
    const salesRole = roles.find((r: any) => r.name === 'SALESPERSON');
    expect(estRole).toBeDefined();
    expect(salesRole).toBeDefined();

    await request(app.getHttpServer())
      .post('/api/v1/company/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Lead Estimator',
        email: `est.${suffix}@test.erp`,
        password: 'Password123!',
        roleId: estRole.id,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/company/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Sales Rep',
        email: `sales.${suffix}@test.erp`,
        password: 'Password123!',
        roleId: salesRole.id,
      })
      .expect(201);

    estimatorToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: `est.${suffix}@test.erp`, password: 'Password123!' })
    ).body.accessToken;

    salespersonToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: `sales.${suffix}@test.erp`, password: 'Password123!' })
    ).body.accessToken;
  });

  it('2. Creates Estimate with inline Customer, promotes to QBX Quotation, enforces internal costing RBAC & Salesperson discount cap', async () => {
    // Salesperson cannot apply >25% overall discount
    await request(app.getHttpServer())
      .post('/api/v1/quotations')
      .set('Authorization', `Bearer ${salespersonToken}`)
      .send({
        division: 'HANDYMAN',
        quotationDate: '2026-12-08',
        newCustomer: { name: 'Inline Blocked Customer', stateCode: '27' },
        projectName: 'Blocked High Discount',
        overallDiscountType: 'PERCENT',
        overallDiscountValue: 35,
        items: [{ workCategory: 'Plumbing', description: 'Tap fix', quantity: 1, labourRate: 500 }],
      })
      .expect(403);

    // Estimator creates Cost Estimate with internal costings using company default 12% GST
    const estRes = await request(app.getHttpServer())
      .post('/api/v1/quotations')
      .set('Authorization', `Bearer ${estimatorToken}`)
      .send({
        docMode: 'ESTIMATE',
        division: 'HANDYMAN',
        quotationDate: '2026-12-08',
        validUntil: '2026-12-30',
        newCustomer: {
          name: 'Kavita Kulkarni',
          customerType: 'INDIVIDUAL',
          phone: '+91-9876500112',
          whatsappPhone: '+91-9876500112',
          email: 'kavita@example.in',
          stateCode: '27',
          billingAddress: 'B-202, Kothrud, Pune',
          siteAddress: 'B-202, Kothrud, Pune',
          pinCode: '411038',
        },
        projectName: 'Bathroom CPVC Pipe & Mixer Replacement',
        divisionDetails: {
          serviceCategory: 'PLUMBING',
          serviceName: 'Pipe & Mixer Replacement',
          problemDescription: 'Concealed leakage behind wall mixer',
          inspectionFindings: 'Cracked CPVC elbow',
        },
        overheadCost: 200,
        contingencyCost: 100,
        advancePercent: 30,
        sections: [{ tempId: 's1', title: 'Plumbing & Pipework', sectionType: 'WORK' }],
        items: [
          {
            sectionTempId: 's1',
            workCategory: 'Plumbing & Pipework',
            description: 'Remove damaged pipe and install Astral CPVC 3/4 pipe',
            brandMaterial: 'Astral CPVC',
            unit: 'Running Feet',
            quantity: 10,
            materialRate: 100,
            labourRate: 50,
            internalMaterialCost: 60,
            internalLabourCost: 30,
          },
        ],
      })
      .expect(201);

    handymanQuoteId = estRes.body.id;
    handymanToken = estRes.body.approvalToken;
    expect(estRes.body.quotationNumber).toMatch(/^EST-2026-/);
    expect(Number(estRes.body.gstRate)).toBe(12);
    // Taxable: 1500, 12% GST = 180 (90 CGST + 90 SGST), Total = 1680
    expect(Number(estRes.body.grandTotal)).toBe(1680);
    // Internal Cost: 10*(60+30) + 200 + 100 = 1200 -> Profit = 1500 - 1200 = 300
    expect(Number(estRes.body.estimatedTotalCost)).toBe(1200);
    expect(Number(estRes.body.expectedProfitAmount)).toBe(300);

    // Promote Estimate to Quotation -> must get company prefix QBX
    const promoted = await request(app.getHttpServer())
      .post(`/api/v1/quotations/${handymanQuoteId}/promote`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);
    expect(promoted.body.quotationNumber).toMatch(/^QBX-2026-/);

    // Salesperson CANNOT see internal costing fields
    const salesView = await request(app.getHttpServer())
      .get(`/api/v1/quotations/${handymanQuoteId}`)
      .set('Authorization', `Bearer ${salespersonToken}`)
      .expect(200);
    expect(salesView.body.estimatedTotalCost).toBeUndefined();
    expect(salesView.body.expectedProfitAmount).toBeUndefined();
    expect(salesView.body.items[0].internalMaterialCost).toBeUndefined();
  });

  it('3. Handles public Customer Approval Link, prevents silent overwrite, creates Revision V2 & converts Handyman & Renovation into Service Job / Project', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/quotations/${handymanQuoteId}/transition`)
      .set('Authorization', `Bearer ${salespersonToken}`)
      .send({ action: 'MARK_SENT' })
      .expect(201);

    // Public approval portal open -> marks VIEWED & never exposes internal costing
    const pubView = await request(app.getHttpServer())
      .get(`/api/v1/public/quotations/${handymanToken}`)
      .expect(200);
    expect(pubView.body.status).toBe('VIEWED');
    expect(pubView.body.estimatedTotalCost).toBeUndefined();

    // Public customer accepts quotation
    const pubDecide = await request(app.getHttpServer())
      .post(`/api/v1/public/quotations/${handymanToken}/decide`)
      .send({
        decision: 'ACCEPTED',
        customerName: 'Kavita Kulkarni',
        comments: 'Approved. Please proceed tomorrow.',
        signatureData: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      })
      .expect(201);
    expect(pubDecide.body.status).toBe('ACCEPTED');

    // Silent overwrite of ACCEPTED quotation must fail
    await request(app.getHttpServer())
      .patch(`/api/v1/quotations/${handymanQuoteId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        division: 'HANDYMAN',
        quotationDate: '2026-12-08',
        customerId: pubView.body.customerId,
        projectName: 'Silently Altered',
        items: [{ workCategory: 'Plumbing', description: 'Altered', quantity: 1, labourRate: 999 }],
      })
      .expect(400);

    // Convert ACCEPTED Handyman quotation -> creates ServiceBooking + blocks duplicate
    const conv1 = await request(app.getHttpServer())
      .post(`/api/v1/quotations/${handymanQuoteId}/convert`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);
    expect(conv1.body.convertedType).toBe('SERVICE_JOB');
    expect(conv1.body.booking.bookingNumber).toMatch(/^SRV-/);

    await request(app.getHttpServer())
      .post(`/api/v1/quotations/${handymanQuoteId}/convert`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    // Create Renovation quotation, revise it to V2 preserving V1 history, accept & convert -> Renovation Project + Scope items
    const renRes = await request(app.getHttpServer())
      .post('/api/v1/quotations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        division: 'RENOVATION',
        quotationDate: '2026-12-08',
        customerId: pubView.body.customerId,
        projectName: '3BHK Kitchen & Living Renovation',
        sections: [{ tempId: 'r1', title: '11. Kitchen Renovation', roomName: 'Kitchen', sectionType: 'ROOM' }],
        items: [
          {
            sectionTempId: 'r1',
            workCategory: '11. Kitchen Renovation',
            description: 'Modular Kitchen Carcass & Granite Countertop',
            unit: 'Sq. Ft.',
            quantity: 100,
            materialRate: 800,
            labourRate: 400,
          },
        ],
      })
      .expect(201);
    renovationQuoteId = renRes.body.id;

    // Create V2 Revision
    const revRes = await request(app.getHttpServer())
      .post(`/api/v1/quotations/${renovationQuoteId}/revise`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        revisionReason: 'Upgraded hardware to Hettich soft-close',
        revisedItems: [
          {
            sectionTitle: '11. Kitchen Renovation',
            roomName: 'Kitchen',
            workCategory: '11. Kitchen Renovation',
            description: 'Modular Kitchen Carcass & Granite Countertop',
            unit: 'Sq. Ft.',
            quantity: 100,
            materialRate: 950,
            labourRate: 450,
          },
          {
            sectionTitle: '7. Flooring',
            roomName: 'Living Room',
            workCategory: '7. Flooring',
            description: 'Vitrified Tile Installation',
            unit: 'Sq. Ft.',
            quantity: 200,
            materialRate: 120,
            labourRate: 80,
          },
        ],
      })
      .expect(201);
    expect(revRes.body.versionNumber).toBe(2);
    expect(revRes.body.versions).toHaveLength(1);
    expect(revRes.body.versions[0].diffSummary.addedItems).toContain('Vitrified Tile Installation');

    await request(app.getHttpServer())
      .post(`/api/v1/quotations/${renovationQuoteId}/decide`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'ACCEPTED', customerName: 'Kavita Kulkarni' })
      .expect(201);

    const convRen = await request(app.getHttpServer())
      .post(`/api/v1/quotations/${renovationQuoteId}/convert`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);
    expect(convRen.body.convertedType).toBe('RENOVATION_PROJECT');
    expect(convRen.body.project.projectCategory).toBe('RENOVATION');

    const scopesCount = await prisma.renovationScopeItem.count({
      where: { projectId: convRen.body.project.id },
    });
    expect(scopesCount).toBe(2);

    // Create Construction quotation & verify PDF binary download across formats
    const conRes = await request(app.getHttpServer())
      .post('/api/v1/quotations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        division: 'NEW_CONSTRUCTION',
        quotationDate: '2026-12-08',
        customerId: pubView.body.customerId,
        projectName: 'G+2 Villa Turnkey Construction',
        pricingFormat: 'LUMP_SUM',
        items: [
          {
            workCategory: '5. RCC Work',
            description: 'M25 RCC Structural Frame',
            unit: 'Cubic Meter',
            quantity: 50,
            materialRate: 5000,
            labourRate: 1500,
          },
        ],
      })
      .expect(201);
    constructionQuoteId = conRes.body.id;

    const pdfRes = await request(app.getHttpServer())
      .get(`/api/v1/quotations/${handymanQuoteId}/pdf?format=DETAILED`)
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect((pdfRes.body as Buffer).toString('latin1', 0, 5)).toBe('%PDF-');

    const dash = await request(app.getHttpServer())
      .get('/api/v1/quotations/dashboard')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(dash.body.stats.totalQuotations).toBeGreaterThanOrEqual(3);
    expect(constructionQuoteId).toBeTruthy();
  });
});
