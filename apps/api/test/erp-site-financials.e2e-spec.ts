import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('MasTec ERP Site-wise & Project-wise Financial Dashboard (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = `F${Date.now().toString().slice(-6)}`;
  let adminToken = '';
  let customerId = '';
  let project1Id = '';
  let site1Id = '';
  let project2Id = '';
  let site2Id = '';
  let receipt1Id = '';
  let receipt2Id = '';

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

  it('1. Registers company, creates revised quotation -> project 1 & site 1, plus separate project 2 & site 2', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyName: `MasTec SiteFin ${suffix}`,
        companyCode: `SF${suffix}`,
        stateCode: '27',
        adminFullName: 'Owner Fin',
        adminEmail: `fin.${suffix}@test.erp`,
        adminPassword: 'Password123!',
      })
      .expect(201);
    adminToken = reg.body.accessToken;

    const cust = await request(app.getHttpServer())
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: `CF-${suffix}`,
        name: 'Vikram Deshmukh',
        phone: '+91-9811122334',
        stateCode: '27',
      })
      .expect(201);
    customerId = cust.body.id;

    // Quotation V1 = 100,000 (excl GST 0 for clean arithmetic verification, internal cost 75,000)
    const qRes = await request(app.getHttpServer())
      .post('/api/v1/quotations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        division: 'NEW_CONSTRUCTION',
        quotationDate: '2026-12-08',
        customerId,
        projectName: 'Deshmukh Villa Phase 1',
        gstRate: 0,
        items: [
          {
            workCategory: '5. RCC Work',
            description: 'Superstructure RCC & Masonry',
            unit: 'Sq. Ft.',
            quantity: 100,
            materialRate: 700,
            labourRate: 300,
            internalMaterialCost: 500,
            internalLabourCost: 250,
          },
        ],
      })
      .expect(201);

    // Revise to V2 = 120,000
    await request(app.getHttpServer())
      .post(`/api/v1/quotations/${qRes.body.id}/revise`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        revisionReason: 'Added compound wall & elevation cladding',
        revisedItems: [
          {
            workCategory: '5. RCC Work',
            description: 'Superstructure RCC & Masonry',
            unit: 'Sq. Ft.',
            quantity: 100,
            materialRate: 850,
            labourRate: 350,
            internalMaterialCost: 500,
            internalLabourCost: 250,
          },
        ],
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/quotations/${qRes.body.id}/decide`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'ACCEPTED', customerName: 'Vikram Deshmukh' })
      .expect(201);

    const conv = await request(app.getHttpServer())
      .post(`/api/v1/quotations/${qRes.body.id}/convert`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);
    project1Id = conv.body.project.id;
    site1Id = conv.body.site.id;

    // Separate Project 2 & Site 2
    const p2 = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: `PRJ2-${suffix}`,
        name: 'Separate Commercial Site',
        contractValue: 50000,
        budgetAmount: 35000,
      })
      .expect(201);
    project2Id = p2.body.id;

    const s2 = await request(app.getHttpServer())
      .post('/api/v1/sites')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        projectId: project2Id,
        code: `S2-${suffix}`,
        name: 'Commercial Plot B',
      })
      .expect(201);
    site2Id = s2.body.id;
  });

  it('2. Records Advance (Liability 2100, NOT Revenue), Progress Receipt, Expenses, blocks cross-site mixing & duplicate idempotency, and reverses cleanly', async () => {
    // Cross-site mixing blocked (project1Id + site2Id)
    await request(app.getHttpServer())
      .post('/api/v1/site-financials/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        paymentDate: '2026-12-08',
        projectId: project1Id,
        siteId: site2Id,
        customerId,
        paymentType: 'ADVANCE',
        paymentMode: 'UPI',
        amount: 30000,
      })
      .expect(400);

    // Advance Receipt = 30,000
    const advKey = `adv-${suffix}`;
    const r1 = await request(app.getHttpServer())
      .post('/api/v1/site-financials/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        paymentDate: '2026-12-08',
        projectId: project1Id,
        siteId: site1Id,
        customerId,
        paymentKind: 'RECEIPT',
        paymentType: 'ADVANCE',
        paymentMode: 'UPI',
        amount: 30000,
        transactionReference: 'UPI-ADV-01',
        idempotencyKey: advKey,
      })
      .expect(201);
    receipt1Id = r1.body.id;
    expect(r1.body.receiptNumber).toMatch(/^RCP-/);

    // Duplicate payment blocked
    await request(app.getHttpServer())
      .post('/api/v1/site-financials/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        paymentDate: '2026-12-08',
        projectId: project1Id,
        siteId: site1Id,
        customerId,
        paymentType: 'ADVANCE',
        paymentMode: 'UPI',
        amount: 30000,
        idempotencyKey: advKey,
      })
      .expect(409);

    // Check advance rule: included ONCE in Total Received (30k), NOT treated as Revenue (recognizedRevenue = 0)!
    const afterAdv = await request(app.getHttpServer())
      .get(`/api/v1/site-financials/projects/${project1Id}?siteId=${site1Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(afterAdv.body.summary.originalQuotationAmount).toBe(100000);
    expect(afterAdv.body.summary.approvedRevisedQuotationAmount).toBe(120000);
    expect(afterAdv.body.summary.totalAdvanceReceived).toBe(30000);
    expect(afterAdv.body.summary.totalAmountReceived).toBe(30000);
    expect(afterAdv.body.summary.recognizedRevenue).toBe(0);
    expect(afterAdv.body.summary.totalOutstandingAmount).toBe(90000);

    // Foundation stage payment = 40,000 via BANK
    const r2 = await request(app.getHttpServer())
      .post('/api/v1/site-financials/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        paymentDate: '2026-12-08',
        projectId: project1Id,
        siteId: site1Id,
        customerId,
        paymentKind: 'RECEIPT',
        paymentType: 'FOUNDATION',
        paymentMode: 'BANK',
        amount: 40000,
        transactionReference: 'NEFT-FND-02',
      })
      .expect(201);
    receipt2Id = r2.body.id;

    // Contractor Expense (15,000) + Transport Expense (5,000)
    await request(app.getHttpServer())
      .post('/api/v1/site-financials/expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        expenseDate: '2026-12-08',
        projectId: project1Id,
        siteId: site1Id,
        category: 'CONTRACTOR',
        vendorOrContractorName: 'Patil Civil Contractors',
        description: 'Foundation shuttering & footing crew',
        amount: 15000,
        paymentMode: 'BANK',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/site-financials/expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        expenseDate: '2026-12-08',
        projectId: project1Id,
        siteId: site1Id,
        category: 'TRANSPORT',
        vendorOrContractorName: 'Shree Ganesh Tempo',
        description: 'Aggregate & steel haulage',
        amount: 5000,
        paymentMode: 'CASH',
      })
      .expect(201);

    // Verify full 17 metrics
    const fin = await request(app.getHttpServer())
      .get(`/api/v1/site-financials/projects/${project1Id}?siteId=${site1Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(fin.body.summary.totalAdvanceReceived).toBe(30000);
    expect(fin.body.summary.totalProgressPaymentsReceived).toBe(40000);
    expect(fin.body.summary.totalAmountReceived).toBe(70000);
    expect(fin.body.summary.totalOutstandingAmount).toBe(50000);
    expect(fin.body.summary.totalContractorPayment).toBe(15000);
    expect(fin.body.summary.totalOtherSiteExpenses).toBe(5000);
    expect(fin.body.summary.totalProjectExpenses).toBe(20000);
    expect(fin.body.summary.recognizedRevenue).toBe(40000);
    expect(fin.body.summary.actualProfit).toBe(20000); // 40k rev - 20k expenses
    expect(fin.body.summary.estimatedProfit).toBe(45000); // 120k - 75k

    // Project 2 must have zero receipts/expenses (site isolation)
    const fin2 = await request(app.getHttpServer())
      .get(`/api/v1/site-financials/projects/${project2Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(fin2.body.summary.totalAmountReceived).toBe(0);
    expect(fin2.body.summary.totalProjectExpenses).toBe(0);

    // Reverse receipt2 (40,000) -> Total Received reverts to 30,000 and Recognized Revenue to 0
    await request(app.getHttpServer())
      .post(`/api/v1/site-financials/receipts/${receipt2Id}/reverse`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Cheque / NEFT bounced' })
      .expect(201);

    const afterRev = await request(app.getHttpServer())
      .get(`/api/v1/site-financials/projects/${project1Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(afterRev.body.summary.totalAmountReceived).toBe(30000);
    expect(afterRev.body.summary.recognizedRevenue).toBe(0);

    // Verify all posted journals in Prisma are balanced
    const unbalanced = await prisma.journalEntry.findMany({
      where: { company: { code: `SF${suffix}` } },
      select: { totalDebit: true, totalCredit: true },
    });
    for (const jv of unbalanced) {
      expect(Number(jv.totalDebit)).toBe(Number(jv.totalCredit));
    }

    // Verify Receipt PDF & Site Statement PDF & Company Overview PDF
    const rcptPdf = await request(app.getHttpServer())
      .get(`/api/v1/site-financials/receipts/${receipt1Id}/pdf`)
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect((rcptPdf.body as Buffer).toString('latin1', 0, 5)).toBe('%PDF-');

    const stmtPdf = await request(app.getHttpServer())
      .get(`/api/v1/site-financials/projects/${project1Id}/statement-pdf`)
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect((stmtPdf.body as Buffer).toString('latin1', 0, 5)).toBe('%PDF-');

    const overview = await request(app.getHttpServer())
      .get('/api/v1/site-financials/company-overview?division=CONSTRUCTION')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(overview.body.rows.length).toBeGreaterThanOrEqual(2);
  });
});
