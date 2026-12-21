import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('MasTec ERP Advanced Site-Wise Material Tracking & Cost Management (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = `M${Date.now().toString().slice(-6)}`;
  let adminToken = '';
  let projectId = '';
  let siteId = '';
  let supplierId = '';
  let materialId = '';
  let purchaseId = '';
  let issueId = '';
  let returnId = '';
  let wastageId = '';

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

  it('1. Sets up company, project/site, supplier & material, and records Direct Site Purchase + Supplier Payment', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyName: `MasTec SiteMat ${suffix}`,
        companyCode: `SM${suffix}`,
        stateCode: '27',
        adminFullName: 'Owner Mat',
        adminEmail: `mat.${suffix}@test.erp`,
        adminPassword: 'Password123!',
      })
      .expect(201);
    adminToken = reg.body.accessToken;

    const proj = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: `PM-${suffix}`,
        name: 'Metro Tower Site A',
        contractValue: 200000,
        budgetAmount: 150000,
      })
      .expect(201);
    projectId = proj.body.id;

    const site = await request(app.getHttpServer())
      .post('/api/v1/sites')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        projectId,
        code: `ST-${suffix}`,
        name: 'Tower A Plot',
      })
      .expect(201);
    siteId = site.body.id;

    const supp = await request(app.getHttpServer())
      .post('/api/v1/procurement/suppliers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: `SUP-${suffix}`,
        name: 'UltraTech Traders',
        stateCode: '27',
      })
      .expect(201);
    supplierId = supp.body.id;

    const mat = await request(app.getHttpServer())
      .post('/api/v1/procurement/materials')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: `CEM-${suffix}`,
        name: 'OPC 53 Grade Cement',
        category: 'CEMENT',
        uom: 'BAG',
        gstRate: 18,
        standardRate: 400,
      })
      .expect(201);
    materialId = mat.body.id;

    // Configure site reorder level = 30 bags, budget = 40000
    await request(app.getHttpServer())
      .post('/api/v1/site-materials/configs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        siteId,
        materialId,
        reorderLevel: 30,
        budgetAmount: 40000,
      })
      .expect(201);

    // Direct Site Purchase: 50 bags @ 400 = 20,000 + 18% GST = 23,600, paid 10,000 now
    const pur = await request(app.getHttpServer())
      .post('/api/v1/site-materials/purchases')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        purchaseDate: '2026-12-08',
        siteId,
        supplierId,
        purchaseRoute: 'SITE',
        invoiceNumber: 'INV-UT-101',
        paymentMode: 'BANK',
        paidNowAmount: 10000,
        items: [
          {
            materialId,
            brand: 'UltraTech',
            quantity: 50,
            purchaseRate: 400,
            gstRate: 18,
          },
        ],
      })
      .expect(201);
    purchaseId = pur.body.id;
    expect(pur.body.paymentStatus).toBe('PARTIAL');
    expect(Number(pur.body.totalAmount)).toBe(23600);

    // Pay remaining 13,600 to supplier
    await request(app.getHttpServer())
      .post('/api/v1/site-materials/supplier-payments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        paymentDate: '2026-12-08',
        supplierId,
        purchaseInvoiceId: purchaseId,
        siteId,
        amount: 13600,
        paymentMode: 'UPI',
        referenceNo: 'UPI-SUP-99',
      })
      .expect(201);
  });

  it('2. Tracks Material Issue -> Actual Consumption (from issued) -> Return to Store -> Wastage -> Prevents Negative Stock & Reports PDF', async () => {
    // Issue 30 bags to Foundation crew (store balance becomes 50 - 30 = 20, zero consumption expense yet)
    const iss = await request(app.getHttpServer())
      .post('/api/v1/site-materials/issues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        issueDate: '2026-12-08',
        siteId,
        materialId,
        issuedQty: 30,
        workActivity: 'Foundation',
        floorArea: 'Footing F1-F4',
        issuedTo: 'Ramesh Mason Crew',
      })
      .expect(201);
    issueId = iss.body.id;

    // Attempting to issue 50 more bags must fail (only 20 in store -> prevent negative stock)
    await request(app.getHttpServer())
      .post('/api/v1/site-materials/issues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        issueDate: '2026-12-08',
        siteId,
        materialId,
        issuedQty: 50,
        workActivity: 'Slab',
        issuedTo: 'Crew B',
      })
      .expect(400);

    // Consume 20 bags against the 30 issued bags (does NOT double-deduct store stock, posts 8,000 expense!)
    await request(app.getHttpServer())
      .post('/api/v1/site-materials/consumptions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        consumptionDate: '2026-12-08',
        siteId,
        materialId,
        issueId,
        consumedQty: 20,
        workActivity: 'Foundation',
        floorArea: 'Footing F1-F4',
      })
      .expect(201);

    // Return 5 unused bags from crew back to site store (pending -> approve -> store becomes 20 + 5 = 25)
    const ret = await request(app.getHttpServer())
      .post('/api/v1/site-materials/returns')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        returnType: 'RETURN_TO_STORE',
        returnDate: '2026-12-08',
        siteId,
        materialId,
        returnQty: 5,
        condition: 'Sealed Bags',
        reason: 'Excess after footing pour',
        returnedBy: 'Ramesh Mason Crew',
      })
      .expect(201);
    returnId = ret.body.id;

    await request(app.getHttpServer())
      .post(`/api/v1/site-materials/returns/${returnId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    // Wastage of 5 bags from already-issued batch (deductFromStoreStock: false, pending -> approve -> posts 2,000 Wastage 5003)
    const wst = await request(app.getHttpServer())
      .post('/api/v1/site-materials/wastages')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        wastageDate: '2026-12-08',
        siteId,
        materialId,
        workActivity: 'Foundation',
        wastageQty: 5,
        reason: 'WEATHER_DAMAGE',
        deductFromStoreStock: false,
      })
      .expect(201);
    wastageId = wst.body.id;

    await request(app.getHttpServer())
      .post(`/api/v1/site-materials/wastages/${wastageId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    // Verify Site Materials Dashboard
    const dash = await request(app.getHttpServer())
      .get(`/api/v1/site-materials/sites/${siteId}/dashboard`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(dash.body.summary.totalMaterialPurchaseAmount).toBe(23600);
    expect(dash.body.summary.totalSupplierPayments).toBe(23600);
    expect(dash.body.summary.supplierOutstandingAmount).toBe(0);
    expect(dash.body.summary.totalMaterialIssuedQty).toBe(30);
    expect(dash.body.summary.totalMaterialConsumedQty).toBe(20);
    expect(dash.body.summary.totalMaterialConsumedCost).toBe(8000);
    expect(dash.body.summary.totalMaterialWastageQty).toBe(5);
    expect(dash.body.summary.materialWastageCost).toBe(2000);
    expect(dash.body.summary.availableMaterialStockQty).toBe(25);
    expect(dash.body.summary.currentStockValue).toBe(10000);
    // Unaccounted issued: 30 issued - 20 consumed - 5 returned - 5 wasted = 0!
    expect(dash.body.materialTable[0].unaccountedIssuedQty).toBe(0);
    // Low stock alert fires because 25 <= reorderLevel 30
    expect(dash.body.alerts.some((a: any) => a.type === 'LOW_STOCK')).toBe(true);

    // Verify integration with Site Financials (no double counting: actualMaterialCost = 8,000 + 2,000 = 10,000, NOT Purchase + Consumption!)
    const fin = await request(app.getHttpServer())
      .get(`/api/v1/site-financials/projects/${projectId}?siteId=${siteId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(fin.body.summary.totalMaterialPurchaseCost).toBe(23600);
    expect(fin.body.summary.materialConsumptionCost).toBe(8000);
    expect(fin.body.summary.materialWastageCost).toBe(2000);
    expect(fin.body.summary.actualMaterialCost).toBe(10000);
    expect(fin.body.summary.availableStockValue).toBe(10000);
    expect(fin.body.summary.totalProjectExpenses).toBe(10000);

    // Verify balanced accounting journals
    const journals = await prisma.journalEntry.findMany({
      where: { company: { code: `SM${suffix}` } },
      select: { totalDebit: true, totalCredit: true },
    });
    for (const jv of journals) {
      expect(Number(jv.totalDebit)).toBe(Number(jv.totalCredit));
    }

    // Verify Report PDF download
    const pdfRes = await request(app.getHttpServer())
      .get(`/api/v1/site-materials/sites/${siteId}/reports/pdf?type=MOVEMENT_LEDGER`)
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect((pdfRes.body as Buffer).toString('latin1', 0, 5)).toBe('%PDF-');
  });
});
