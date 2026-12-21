import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('BuildTrack ERP Phase 1-3 Acceptance Tests (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = Date.now().toString().slice(-6);
  let tokenA = '';
  let tokenB = '';
  let siteEngineerTokenA = '';

  let projectIdA = '';
  let siteIdA1 = '';
  let siteIdA2 = '';
  let centralWhIdA = '';
  let siteWhIdA1 = '';

  let dailyWorkerId = '';
  let pieceWorkerId = '';
  let wageItemId = '';

  let intraSupplierId = '';
  let interSupplierId = '';
  let cementMaterialId = '';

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

  it('1. Registers two independent companies with complete tenant isolation & RBAC', async () => {
    const resA = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyName: `Alpha Infra ${suffix}`,
        companyCode: `ALPHA${suffix}`,
        stateCode: '27',
        adminFullName: 'Alpha Admin',
        adminEmail: `alpha.${suffix}@test.erp`,
        adminPassword: 'Password123!',
      })
      .expect(201);

    tokenA = resA.body.accessToken;
    expect(tokenA).toBeTruthy();

    const resB = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyName: `Beta Civil ${suffix}`,
        companyCode: `BETA${suffix}`,
        stateCode: '29',
        adminFullName: 'Beta Admin',
        adminEmail: `beta.${suffix}@test.erp`,
        adminPassword: 'Password123!',
      })
      .expect(201);

    tokenB = resB.body.accessToken;

    // Create Site Engineer user in Company A to test backend RBAC
    const rolesRes = await request(app.getHttpServer())
      .get('/api/v1/company/roles')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    const siteEngRole = rolesRes.body.find((r: any) => r.name === 'SITE_ENGINEER');
    expect(siteEngRole).toBeTruthy();

    await request(app.getHttpServer())
      .post('/api/v1/company/users')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fullName: 'Site Engineer A',
        email: `eng.${suffix}@test.erp`,
        password: 'Password123!',
        roleId: siteEngRole.id,
      })
      .expect(201);

    const engLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: `eng.${suffix}@test.erp`,
        password: 'Password123!',
      })
      .expect(201);
    siteEngineerTokenA = engLogin.body.accessToken;
  });

  it('2. Creates Projects & Sites in Company A and verifies Company B cannot see them', async () => {
    const prj = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        code: `PRJ-${suffix}`,
        name: 'Skyline Commercial Tower',
        industryType: 'COMMERCIAL',
        contractValue: 25000000,
        budgetAmount: 19000000,
      })
      .expect(201);
    projectIdA = prj.body.id;

    const s1 = await request(app.getHttpServer())
      .post('/api/v1/sites')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        projectId: projectIdA,
        code: `S1-${suffix}`,
        name: 'Tower A Podium',
        stateCode: '27',
      })
      .expect(201);
    siteIdA1 = s1.body.id;
    siteWhIdA1 = s1.body.warehouse.id;

    const s2 = await request(app.getHttpServer())
      .post('/api/v1/sites')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        projectId: projectIdA,
        code: `S2-${suffix}`,
        name: 'Tower B Annex',
        stateCode: '27',
      })
      .expect(201);
    siteIdA2 = s2.body.id;

    // Company B sees 0 projects from Company A
    const listB = await request(app.getHttpServer())
      .get('/api/v1/projects')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    expect(listB.body).toHaveLength(0);

    // Company B cannot create a site under Company A's project
    await request(app.getHttpServer())
      .post('/api/v1/sites')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        projectId: projectIdA,
        code: `HACK-${suffix}`,
        name: 'Cross Tenant Attempt',
      })
      .expect(404);

    const whRes = await request(app.getHttpServer())
      .get('/api/v1/inventory/warehouses')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    centralWhIdA = whRes.body.find((w: any) => w.type === 'CENTRAL').id;
    expect(centralWhIdA).toBeTruthy();
  });

  it('3. Enforces duplicate & cross-site attendance guards, computes multi-model wages, advances & payments', async () => {
    const w1 = await request(app.getHttpServer())
      .post('/api/v1/labour/workers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        code: `MASON-${suffix}`,
        fullName: 'Ramesh Yadav',
        trade: 'MASON',
        wageModel: 'DAILY',
        baseRate: 1000,
        overtimeHourlyRate: 150,
      })
      .expect(201);
    dailyWorkerId = w1.body.id;

    const w2 = await request(app.getHttpServer())
      .post('/api/v1/labour/workers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        code: `PIECE-${suffix}`,
        fullName: 'Suresh Verma',
        trade: 'PLASTER',
        wageModel: 'PIECE_RATE',
        baseRate: 0,
        overtimeHourlyRate: 100,
      })
      .expect(201);
    pieceWorkerId = w2.body.id;

    // Site Engineer marks attendance
    await request(app.getHttpServer())
      .post('/api/v1/labour/attendance')
      .set('Authorization', `Bearer ${siteEngineerTokenA}`)
      .send({
        projectId: projectIdA,
        siteId: siteIdA1,
        labourId: dailyWorkerId,
        attendanceDate: '2026-12-01',
        status: 'PRESENT',
        regularHours: 8,
        overtimeHours: 2,
      })
      .expect(201);

    // Same site duplicate blocked (409)
    await request(app.getHttpServer())
      .post('/api/v1/labour/attendance')
      .set('Authorization', `Bearer ${siteEngineerTokenA}`)
      .send({
        projectId: projectIdA,
        siteId: siteIdA1,
        labourId: dailyWorkerId,
        attendanceDate: '2026-12-01',
        status: 'PRESENT',
      })
      .expect(409);

    // Cross-site duplicate blocked (409)
    await request(app.getHttpServer())
      .post('/api/v1/labour/attendance')
      .set('Authorization', `Bearer ${siteEngineerTokenA}`)
      .send({
        projectId: projectIdA,
        siteId: siteIdA2,
        labourId: dailyWorkerId,
        attendanceDate: '2026-12-01',
        status: 'PRESENT',
      })
      .expect(409);

    // Piece-rate worker work measurement
    await request(app.getHttpServer())
      .post('/api/v1/labour/measurements')
      .set('Authorization', `Bearer ${siteEngineerTokenA}`)
      .send({
        projectId: projectIdA,
        siteId: siteIdA1,
        labourId: pieceWorkerId,
        workDate: '2026-12-01',
        taskDescription: 'External Plastering',
        unit: 'SQFT',
        quantity: 50,
        ratePerUnit: 40,
      })
      .expect(201);

    // Issue Advance of 400 INR to dailyWorkerId
    await request(app.getHttpServer())
      .post('/api/v1/labour/advances')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        projectId: projectIdA,
        siteId: siteIdA1,
        labourId: dailyWorkerId,
        advanceDate: '2026-12-01',
        amount: 400,
        paymentMode: 'CASH',
      })
      .expect(201);

    // Calculate Wage Run (dailyWorker: 1000 + 2*150 = 1300 gross, 400 advance deducted -> 900 net; pieceWorker: 2000 net)
    const runRes = await request(app.getHttpServer())
      .post('/api/v1/labour/wage-runs/calculate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        projectId: projectIdA,
        siteId: siteIdA1,
        periodStart: '2026-12-01',
        periodEnd: '2026-12-01',
      })
      .expect(201);

    expect(Number(runRes.body.totalGross)).toBe(3300);
    expect(Number(runRes.body.totalDeductions)).toBe(400);
    expect(Number(runRes.body.totalNet)).toBe(2900);

    // Site Engineer cannot approve wage run (RBAC 403)
    await request(app.getHttpServer())
      .post(`/api/v1/labour/wage-runs/${runRes.body.id}/approve`)
      .set('Authorization', `Bearer ${siteEngineerTokenA}`)
      .expect(403);

    // Company Admin approves wage run
    const approvedRun = await request(app.getHttpServer())
      .post(`/api/v1/labour/wage-runs/${runRes.body.id}/approve`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);

    const dailyItem = approvedRun.body.items.find((i: any) => i.labourId === dailyWorkerId);
    wageItemId = dailyItem.id;
    expect(Number(dailyItem.netPayable)).toBe(900);

    // Partial wage payment of 500 with idempotencyKey
    await request(app.getHttpServer())
      .post('/api/v1/labour/payments')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        wageSheetItemId: wageItemId,
        paymentDate: '2026-12-02',
        amount: 500,
        paymentMode: 'BANK',
        idempotencyKey: `pay1-${suffix}`,
      })
      .expect(201);

    // Duplicate idempotencyKey blocked (409)
    await request(app.getHttpServer())
      .post('/api/v1/labour/payments')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        wageSheetItemId: wageItemId,
        paymentDate: '2026-12-02',
        amount: 400,
        paymentMode: 'BANK',
        idempotencyKey: `pay1-${suffix}`,
      })
      .expect(409);

    // Overpayment blocked (400)
    await request(app.getHttpServer())
      .post('/api/v1/labour/payments')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        wageSheetItemId: wageItemId,
        paymentDate: '2026-12-02',
        amount: 450,
        paymentMode: 'BANK',
        idempotencyKey: `pay-over-${suffix}`,
      })
      .expect(400);

    // Pay exact remaining 400
    const finalPay = await request(app.getHttpServer())
      .post('/api/v1/labour/payments')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        wageSheetItemId: wageItemId,
        paymentDate: '2026-12-02',
        amount: 400,
        paymentMode: 'BANK',
        idempotencyKey: `pay2-${suffix}`,
      })
      .expect(201);
    expect(finalPay.body.itemStatus).toBe('PAID');

    // Worker ledger running balance should be 0
    const ledger = await request(app.getHttpServer())
      .get(`/api/v1/labour/workers/${dailyWorkerId}/ledger`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(Number(ledger.body.entries[0].runningBalance)).toBe(0);
  });

  it('4. Executes PR -> PO (Central + Direct-to-Site + GST) -> GRN -> Transfer -> Issuance vs Consumption -> Wastage & Balanced Journals', async () => {
    const sIntra = await request(app.getHttpServer())
      .post('/api/v1/procurement/suppliers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ code: `SUP-IN-${suffix}`, name: 'Pune Cement Depot', stateCode: '27' })
      .expect(201);
    intraSupplierId = sIntra.body.id;

    const sInter = await request(app.getHttpServer())
      .post('/api/v1/procurement/suppliers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ code: `SUP-OUT-${suffix}`, name: 'Bangalore Steel Corp', stateCode: '29' })
      .expect(201);
    interSupplierId = sInter.body.id;

    const mat = await request(app.getHttpServer())
      .post('/api/v1/procurement/materials')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sku: `CEM-${suffix}`,
        name: 'OPC 53 Cement',
        category: 'CEMENT',
        uom: 'BAG',
        gstRate: 28,
        standardRate: 400,
        reorderLevel: 10,
      })
      .expect(201);
    cementMaterialId = mat.body.id;

    // 1. Central Warehouse PO (Intra-state -> CGST + SGST)
    const poCentral = await request(app.getHttpServer())
      .post('/api/v1/procurement/purchase-orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        supplierId: intraSupplierId,
        projectId: projectIdA,
        destinationType: 'CENTRAL_WAREHOUSE',
        orderDate: '2026-12-01',
        items: [{ materialId: cementMaterialId, orderedQty: 100, unitRate: 400, gstRate: 28 }],
      })
      .expect(201);

    expect(Number(poCentral.body.subtotal)).toBe(40000);
    expect(Number(poCentral.body.cgstTotal)).toBe(5600);
    expect(Number(poCentral.body.sgstTotal)).toBe(5600);
    expect(Number(poCentral.body.igstTotal)).toBe(0);
    expect(Number(poCentral.body.grandTotal)).toBe(51200);

    // Site engineer cannot approve PO (403)
    await request(app.getHttpServer())
      .post(`/api/v1/procurement/purchase-orders/${poCentral.body.id}/approve`)
      .set('Authorization', `Bearer ${siteEngineerTokenA}`)
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/procurement/purchase-orders/${poCentral.body.id}/approve`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);

    // GRN 100 bags into Central Warehouse
    await request(app.getHttpServer())
      .post('/api/v1/procurement/grns')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        poId: poCentral.body.id,
        receivedDate: '2026-12-02',
        items: [{ poItemId: poCentral.body.items[0].id, acceptedQty: 100 }],
      })
      .expect(201);

    // 2. Direct-to-Site PO (Inter-state -> IGST)
    const poDirectSite = await request(app.getHttpServer())
      .post('/api/v1/procurement/purchase-orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        supplierId: interSupplierId,
        projectId: projectIdA,
        siteId: siteIdA1,
        destinationType: 'SITE',
        orderDate: '2026-12-02',
        items: [{ materialId: cementMaterialId, orderedQty: 20, unitRate: 400, gstRate: 28 }],
      })
      .expect(201);
    expect(Number(poDirectSite.body.igstTotal)).toBe(2240);

    await request(app.getHttpServer())
      .post(`/api/v1/procurement/purchase-orders/${poDirectSite.body.id}/approve`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/procurement/grns')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        poId: poDirectSite.body.id,
        receivedDate: '2026-12-02',
        items: [{ poItemId: poDirectSite.body.items[0].id, acceptedQty: 20 }],
      })
      .expect(201);

    // 3. Stock Transfer: 30 bags from Central Warehouse -> Site 1 Store
    await request(app.getHttpServer())
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fromWarehouseId: centralWhIdA,
        toWarehouseId: siteWhIdA1,
        projectId: projectIdA,
        siteId: siteIdA1,
        transferDate: '2026-12-03',
        items: [{ materialId: cementMaterialId, quantity: 30 }],
      })
      .expect(201);

    // 4. Separate Material Issuance (5 bags) vs Consumption (15 bags) vs Wastage (2 bags) at Site 1
    await request(app.getHttpServer())
      .post('/api/v1/inventory/issuance')
      .set('Authorization', `Bearer ${siteEngineerTokenA}`)
      .send({
        warehouseId: siteWhIdA1,
        materialId: cementMaterialId,
        projectId: projectIdA,
        siteId: siteIdA1,
        quantity: 5,
        activityTag: 'Staging at Podium Crew',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/inventory/consumption')
      .set('Authorization', `Bearer ${siteEngineerTokenA}`)
      .send({
        warehouseId: siteWhIdA1,
        materialId: cementMaterialId,
        projectId: projectIdA,
        siteId: siteIdA1,
        quantity: 15,
        activityTag: 'Podium Column Concreting',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/inventory/wastage-returns')
      .set('Authorization', `Bearer ${siteEngineerTokenA}`)
      .send({
        movementType: 'WASTAGE',
        warehouseId: siteWhIdA1,
        materialId: cementMaterialId,
        projectId: projectIdA,
        siteId: siteIdA1,
        quantity: 2,
        reason: 'Moisture caking',
      })
      .expect(201);

    // Negative stock blocked: Site 1 has 20 + 30 - 5 - 15 - 2 = 28 bags remaining
    await request(app.getHttpServer())
      .post('/api/v1/inventory/consumption')
      .set('Authorization', `Bearer ${siteEngineerTokenA}`)
      .send({
        warehouseId: siteWhIdA1,
        materialId: cementMaterialId,
        projectId: projectIdA,
        siteId: siteIdA1,
        quantity: 50,
        activityTag: 'Should Fail',
      })
      .expect(400);

    const balancesRes = await request(app.getHttpServer())
      .get('/api/v1/inventory/balances')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    const centralBal = balancesRes.body.find((b: any) => b.warehouseId === centralWhIdA);
    const site1Bal = balancesRes.body.find((b: any) => b.warehouseId === siteWhIdA1);
    expect(Number(centralBal.quantityOnHand)).toBe(70);
    expect(Number(site1Bal.quantityOnHand)).toBe(28);

    // 5. Verify Trial Balance is strictly balanced across all journals
    const tbRes = await request(app.getHttpServer())
      .get('/api/v1/accounting/trial-balance')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    const totalDebit = tbRes.body.reduce((s: number, r: any) => s + r.debit, 0);
    const totalCredit = tbRes.body.reduce((s: number, r: any) => s + r.credit, 0);
    expect(Math.round(totalDebit * 100) / 100).toBe(Math.round(totalCredit * 100) / 100);
    expect(totalDebit).toBeGreaterThan(0);

    // Ensure prisma disconnect clean
    await prisma.$disconnect();
  });
});
