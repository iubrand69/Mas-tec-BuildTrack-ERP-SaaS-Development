import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('MasTec / BuildTrack ERP Renovation, Handyman, AMC, PM, Warranty & Invoicing (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = `S${Date.now().toString().slice(-6)}`;
  let token = '';
  let otherToken = '';
  let customerId = '';
  let centralWhId = '';
  let materialId = '';
  let renovationProjectId = '';
  let renovationSiteId = '';
  let technicianId = '';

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

  it('1. Registers tenant + customer + stock baseline with tenant isolation', async () => {
    const regA = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyName: `MasTec Renovations ${suffix}`,
        companyCode: `MST${suffix}`,
        stateCode: '27',
        adminFullName: 'MasTec Admin',
        adminEmail: `mastec.${suffix}@test.erp`,
        adminPassword: 'Password123!',
      })
      .expect(201);
    token = regA.body.accessToken;

    const regB = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyName: `Other Tenant ${suffix}`,
        companyCode: `OTH${suffix}`,
        stateCode: '29',
        adminFullName: 'Other Admin',
        adminEmail: `other.${suffix}@test.erp`,
        adminPassword: 'Password123!',
      })
      .expect(201);
    otherToken = regB.body.accessToken;

    const custRes = await request(app.getHttpServer())
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: `CUST-${suffix}`,
        name: 'Horizon Residency Society',
        customerType: 'SOCIETY',
        stateCode: '27',
        address: 'Baner Road, Pune',
      })
      .expect(201);
    customerId = custRes.body.id;

    // Cross-tenant isolation check on customers
    await request(app.getHttpServer())
      .get(`/api/v1/customers/${customerId}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(404);

    // Seed central stock via PO -> GRN for reuse in Renovation & Handyman jobs
    const sup = await request(app.getHttpServer())
      .post('/api/v1/procurement/suppliers')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: `SUP-${suffix}`, name: 'Hardware Hub', stateCode: '27' })
      .expect(201);

    const mat = await request(app.getHttpServer())
      .post('/api/v1/procurement/materials')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sku: `PIPE-${suffix}`,
        name: 'CPVC Pipe 1-inch',
        category: 'PLUMBING',
        uom: 'NOS',
        gstRate: 18,
        standardRate: 250,
      })
      .expect(201);
    materialId = mat.body.id;

    const whRes = await request(app.getHttpServer())
      .get('/api/v1/inventory/warehouses')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    centralWhId = whRes.body.find((w: any) => w.type === 'CENTRAL').id;

    const prjTemp = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: `BASE-${suffix}`, name: 'Central Procurement Pool' })
      .expect(201);

    const po = await request(app.getHttpServer())
      .post('/api/v1/procurement/purchase-orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        supplierId: sup.body.id,
        projectId: prjTemp.body.id,
        destinationType: 'CENTRAL_WAREHOUSE',
        orderDate: '2026-12-01',
        items: [{ materialId, orderedQty: 50, unitRate: 250, gstRate: 18 }],
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/procurement/purchase-orders/${po.body.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/procurement/grns')
      .set('Authorization', `Bearer ${token}`)
      .send({
        poId: po.body.id,
        receivedDate: '2026-12-01',
        items: [{ poItemId: po.body.items[0].id, acceptedQty: 50 }],
      })
      .expect(201);
  });

  it('2. Integrates Renovation Project with BOQ Scope, Material Consumption, Labour Costing & Billing', async () => {
    const renRes = await request(app.getHttpServer())
      .post('/api/v1/renovation/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: `REN-${suffix}`,
        name: 'Clubhouse Interior & Plumbing Remodel',
        customerId,
        contractValue: 200000,
        budgetAmount: 140000,
      })
      .expect(201);
    renovationProjectId = renRes.body.id;
    renovationSiteId = renRes.body.sites[0].id;

    const scopeRes = await request(app.getHttpServer())
      .post(`/api/v1/renovation/projects/${renovationProjectId}/scopes`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        siteId: renovationSiteId,
        areaZone: 'Main Lobby',
        workCategory: 'PLUMBING',
        description: 'Concealed CPVC piping upgrade',
        uom: 'RFT',
        estimatedQty: 100,
        estimatedRate: 500,
      })
      .expect(201);
    expect(Number(scopeRes.body.estimatedAmount)).toBe(50000);

    // Consume 10 units from Central Warehouse directly onto Renovation Project
    await request(app.getHttpServer())
      .post('/api/v1/inventory/consumption')
      .set('Authorization', `Bearer ${token}`)
      .send({
        warehouseId: centralWhId,
        materialId,
        projectId: renovationProjectId,
        siteId: renovationSiteId,
        quantity: 10,
        activityTag: 'Lobby Renovation Piping',
      })
      .expect(201);

    // Raise Renovation Invoice
    const inv = await request(app.getHttpServer())
      .post(`/api/v1/renovation/projects/${renovationProjectId}/invoice`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 50000, gstRate: 18, invoiceDate: '2026-12-05' })
      .expect(201);
    expect(Number(inv.body.totalAmount)).toBe(59000);

    const listRen = await request(app.getHttpServer())
      .get('/api/v1/renovation/projects')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const found = listRen.body.find((p: any) => p.id === renovationProjectId);
    expect(found.costSummary.actualMaterialCost).toBe(2500);
    expect(found.costSummary.billedAmount).toBe(59000);
  });

  it('3. Executes Handyman Booking -> Technician Assignment -> Material Consumption -> Completion -> Earnings Payout -> GST Invoice & Receipt', async () => {
    const techRes = await request(app.getHttpServer())
      .post('/api/v1/services/technicians')
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: `TEC-${suffix}`,
        fullName: 'Ajay Kulkarni',
        specialty: 'PLUMBING',
        payoutModel: 'COMMISSION_PERCENT',
        baseRate: 400,
        commissionPercent: 50,
      })
      .expect(201);
    technicianId = techRes.body.id;

    const catRes = await request(app.getHttpServer())
      .post('/api/v1/services/catalog')
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: `PLM-${suffix}`,
        name: 'Bathroom Valve Replacement',
        category: 'PLUMBING',
        baseFee: 1000,
        gstRate: 18,
      })
      .expect(201);

    const booking = await request(app.getHttpServer())
      .post('/api/v1/services/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerId,
        serviceItemId: catRes.body.id,
        title: 'Flat 402 Valve Replacement',
        scheduledAt: '2026-12-06T11:00:00.000Z',
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/services/bookings/${booking.body.id}/assign`)
      .set('Authorization', `Bearer ${token}`)
      .send({ technicianId })
      .expect(200);

    // Consume 4 CPVC pipes from Central Warehouse onto this handyman job
    await request(app.getHttpServer())
      .post(`/api/v1/services/bookings/${booking.body.id}/materials`)
      .set('Authorization', `Bearer ${token}`)
      .send({ warehouseId: centralWhId, materialId, quantity: 4 })
      .expect(201);

    // Complete job -> accrues 50% of 1000 = 500 technician earning
    const comp = await request(app.getHttpServer())
      .post(`/api/v1/services/bookings/${booking.body.id}/complete`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(201);
    expect(Number(comp.body.earning.earningAmount)).toBe(500);

    // Settle technician earning payout
    const paidEarning = await request(app.getHttpServer())
      .post(`/api/v1/services/earnings/${comp.body.earning.id}/pay`)
      .set('Authorization', `Bearer ${token}`)
      .send({ paymentDate: '2026-12-06', paymentMode: 'BANK' })
      .expect(201);
    expect(paidEarning.body.status).toBe('PAID');

    // Invoice booking: 1000 labour + (4 * 250 = 1000) material = 2000 + 18% GST = 2360
    const invRes = await request(app.getHttpServer())
      .post(`/api/v1/services/bookings/${booking.body.id}/invoice`)
      .set('Authorization', `Bearer ${token}`)
      .send({ invoiceDate: '2026-12-06' })
      .expect(201);
    expect(Number(invRes.body.totalAmount)).toBe(2360);

    // Collect full payment
    const payRes = await request(app.getHttpServer())
      .post(`/api/v1/services/invoices/${invRes.body.id}/pay`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        paymentDate: '2026-12-06',
        amount: 2360,
        paymentMode: 'BANK',
        idempotencyKey: `srvpay-${suffix}`,
      })
      .expect(201);
    expect(payRes.body.invoice.status).toBe('PAID');
  });

  it('4. Executes AMC Contract -> Preventive Maintenance Job Generation -> Warranty Claim & Balanced Trial Balance', async () => {
    const amcRes = await request(app.getHttpServer())
      .post('/api/v1/services/amcs')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerId,
        projectId: renovationProjectId,
        title: 'Annual Plumbing & Hydro-Pneumatic AMC',
        startDate: '2026-12-01',
        endDate: '2027-11-30',
        contractValue: 24000,
        includedVisits: 4,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/services/amcs/${amcRes.body.id}/invoice`)
      .set('Authorization', `Bearer ${token}`)
      .send({ invoiceDate: '2026-12-01' })
      .expect(201);

    const pmRes = await request(app.getHttpServer())
      .post('/api/v1/services/preventive-schedules')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerId,
        amcContractId: amcRes.body.id,
        assignedTechnicianId: technicianId,
        title: 'Quarterly Pump Inspection',
        assetOrArea: 'Terrace Booster Pump',
        frequencyDays: 90,
        nextDueDate: '2026-12-10',
      })
      .expect(201);

    const pmJob = await request(app.getHttpServer())
      .post(`/api/v1/services/preventive-schedules/${pmRes.body.id}/generate-job`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
    expect(pmJob.body.isCoveredByAmcOrWarranty).toBe(true);

    // Completing PM job increments AMC usedVisits to 1 and accrues technician baseRate payout (400)
    await request(app.getHttpServer())
      .post(`/api/v1/services/bookings/${pmJob.body.id}/complete`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(201);

    const amcList = await request(app.getHttpServer())
      .get('/api/v1/services/amcs')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(amcList.body.find((a: any) => a.id === amcRes.body.id).usedVisits).toBe(1);

    // Warranty Creation & Claim
    const warRes = await request(app.getHttpServer())
      .post('/api/v1/services/warranties')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerId,
        projectId: renovationProjectId,
        itemOrWorkDescription: 'Lobby Waterproofing Workmanship',
        warrantyType: 'WORKMANSHIP',
        startDate: '2026-12-01',
        endDate: '2027-12-01',
      })
      .expect(201);

    const warJob = await request(app.getHttpServer())
      .post('/api/v1/services/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerId,
        warrantyId: warRes.body.id,
        technicianId,
        title: 'Inspect Minor Seepage Under Warranty',
        scheduledAt: '2026-12-12T09:00:00.000Z',
      })
      .expect(201);
    expect(warJob.body.isCoveredByAmcOrWarranty).toBe(true);

    await request(app.getHttpServer())
      .post(`/api/v1/services/bookings/${warJob.body.id}/complete`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(201);

    const warList = await request(app.getHttpServer())
      .get('/api/v1/services/warranties')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(warList.body.find((w: any) => w.id === warRes.body.id).status).toBe('CLAIMED');

    // Verify Central Warehouse remaining stock: 50 received - 10 (renovation) - 4 (handyman) = 36
    const balances = await request(app.getHttpServer())
      .get('/api/v1/inventory/balances')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const centralBal = balances.body.find((b: any) => b.warehouseId === centralWhId && b.materialId === materialId);
    expect(Number(centralBal.quantityOnHand)).toBe(36);

    // Verify unified Trial Balance is strictly balanced across all journals
    const tb = await request(app.getHttpServer())
      .get('/api/v1/accounting/trial-balance')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const totalDebit = tb.body.reduce((s: number, r: any) => s + r.debit, 0);
    const totalCredit = tb.body.reduce((s: number, r: any) => s + r.credit, 0);
    expect(Math.round(totalDebit * 100) / 100).toBe(Math.round(totalCredit * 100) / 100);
    expect(totalDebit).toBeGreaterThan(0);

    await prisma.$disconnect();
  });
});
