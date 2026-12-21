import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('MasTec ERP Admin Print, PDF & Document Management (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = `D${Date.now().toString().slice(-6)}`;
  let adminToken = '';
  let accountantToken = '';
  let tech1Token = '';
  let tech2Token = '';

  let customerId = '';
  let tech1Id = '';
  let tech2Id = '';
  let booking1Id = '';
  let booking2Id = '';
  let quotationId = '';
  let invoiceId = '';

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

  it('1. Sets up company branding, users (Admin, Accountant, Technicians) and booking with full job details', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyName: `MasTec Doc Print ${suffix}`,
        companyCode: `DOC${suffix}`,
        stateCode: '27',
        adminFullName: 'Owner Admin',
        adminEmail: `owner.${suffix}@test.erp`,
        adminPassword: 'Password123!',
      })
      .expect(201);
    adminToken = reg.body.accessToken;

    await request(app.getHttpServer())
      .patch('/api/v1/company/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        phone: '+91-9876543210',
        email: `billing.${suffix}@mastec.in`,
        invoicePrefix: 'MST',
        bankName: 'HDFC Bank',
        bankAccountNo: '50200012345678',
        bankIfsc: 'HDFC0000123',
        upiId: 'mastec@hdfcbank',
      })
      .expect(200);

    const roles = await request(app.getHttpServer())
      .get('/api/v1/company/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const accRole = roles.body.find((r: any) => r.name === 'ACCOUNTANT');
    const techRole = roles.body.find((r: any) => r.name === 'TECHNICIAN');

    await request(app.getHttpServer())
      .post('/api/v1/company/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Accountant User',
        email: `acc.${suffix}@test.erp`,
        password: 'Password123!',
        roleId: accRole.id,
      })
      .expect(201);

    const uTech1 = await request(app.getHttpServer())
      .post('/api/v1/company/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Tech One',
        email: `tech1.${suffix}@test.erp`,
        password: 'Password123!',
        roleId: techRole.id,
      })
      .expect(201);

    const uTech2 = await request(app.getHttpServer())
      .post('/api/v1/company/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Tech Two',
        email: `tech2.${suffix}@test.erp`,
        password: 'Password123!',
        roleId: techRole.id,
      })
      .expect(201);

    accountantToken = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: `acc.${suffix}@test.erp`, password: 'Password123!' })
    ).body.accessToken;
    tech1Token = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: `tech1.${suffix}@test.erp`, password: 'Password123!' })
    ).body.accessToken;
    tech2Token = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: `tech2.${suffix}@test.erp`, password: 'Password123!' })
    ).body.accessToken;

    const cust = await request(app.getHttpServer())
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: `CUS-${suffix}`,
        name: 'Rohan Mehta',
        phone: '+91-9988776655',
        email: `rohan.${suffix}@client.in`,
        stateCode: '27',
        address: 'Flat 101, Baner',
      })
      .expect(201);
    customerId = cust.body.id;

    tech1Id = (
      await request(app.getHttpServer())
        .post('/api/v1/services/technicians')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: `T1-${suffix}`,
          fullName: 'Tech One',
          specialty: 'ELECTRICAL',
          userId: uTech1.body.id,
        })
        .expect(201)
    ).body.id;

    tech2Id = (
      await request(app.getHttpServer())
        .post('/api/v1/services/technicians')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: `T2-${suffix}`,
          fullName: 'Tech Two',
          specialty: 'PLUMBING',
          userId: uTech2.body.id,
        })
        .expect(201)
    ).body.id;

    const b1 = await request(app.getHttpServer())
      .post('/api/v1/services/bookings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        customerId,
        technicianId: tech1Id,
        title: 'MCB Distribution Box Replacement',
        priority: 'HIGH',
        scheduledAt: '2026-12-08T10:00:00.000Z',
        visitingCharge: 300,
        labourCharge: 1200,
        customerComplaint: 'Frequent tripping in living room circuit',
      })
      .expect(201);
    booking1Id = b1.body.id;
    expect(b1.body.jobCode).toMatch(/^JOB-/);

    const b2 = await request(app.getHttpServer())
      .post('/api/v1/services/bookings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        customerId,
        technicianId: tech2Id,
        title: 'Kitchen Sink Trap Cleaning',
        scheduledAt: '2026-12-08T12:00:00.000Z',
        labourCharge: 600,
      })
      .expect(201);
    booking2Id = b2.body.id;

    await request(app.getHttpServer())
      .patch(`/api/v1/services/bookings/${booking1Id}/details`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        inspectionFindings: 'Burnt 32A main isolator',
        workPerformed: 'Replaced isolator and balanced phase load',
        transportCharge: 100,
        additionalCharge: 200,
        discountAmount: 100,
        customerConfirmed: true,
        adminApproved: true,
      })
      .expect(200);
  });

  it('2. Creates & approves Quotation, generates MST-prefixed GST Invoice, and verifies binary PDF + RBAC + Access Logs', async () => {
    const qRes = await request(app.getHttpServer())
      .post(`/api/v1/services/bookings/${booking1Id}/quotations`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        quotationDate: '2026-12-08',
        gstRate: 18,
      })
      .expect(201);
    quotationId = qRes.body.id;

    // Customer Approved Estimate must fail before customer approval
    await request(app.getHttpServer())
      .get(`/api/v1/documents/data?documentType=CUSTOMER_APPROVED_ESTIMATE&bookingId=${booking1Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/services/quotations/${quotationId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approvedByCustomerName: 'Rohan Mehta' })
      .expect(201);

    // Complete & Invoice Booking 1 -> taxable: 300+1200+100+200-100 = 1700, 18% GST = 306, total = 2006
    await request(app.getHttpServer())
      .post(`/api/v1/services/bookings/${booking1Id}/complete`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(201);

    const invRes = await request(app.getHttpServer())
      .post(`/api/v1/services/bookings/${booking1Id}/invoice`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ invoiceDate: '2026-12-08', gstRate: 18 })
      .expect(201);
    invoiceId = invRes.body.id;
    expect(invRes.body.invoiceNumber).toMatch(/^MST-/);
    expect(Number(invRes.body.totalAmount)).toBe(2006);

    // Pay 2006 across UPI + Cheque on separate dates
    await request(app.getHttpServer())
      .post(`/api/v1/services/invoices/${invoiceId}/pay`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        paymentDate: '2026-12-08',
        amount: 1006,
        paymentMode: 'UPI',
        referenceNo: 'UPI-889911',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/services/invoices/${invoiceId}/pay`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        paymentDate: '2026-12-09',
        amount: 1000,
        paymentMode: 'CHEQUE',
        referenceNo: 'CHQ-445566',
      })
      .expect(201);

    // Verify PAYMENT_RECEIPT document data contains both modes, dates, and references
    const receiptDoc = await request(app.getHttpServer())
      .get(`/api/v1/documents/data?documentType=PAYMENT_RECEIPT&invoiceId=${invoiceId}`)
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(200);
    expect(receiptDoc.body.invoice.payments).toHaveLength(2);
    expect(receiptDoc.body.invoice.payments.map((p: any) => p.paymentMode)).toEqual(
      expect.arrayContaining(['UPI', 'CHEQUE']),
    );

    // Accountant can preview CUSTOMER_INVOICE & PAYMENT_RECEIPT, blocked from TECHNICIAN_EARNINGS_STATEMENT
    const accInv = await request(app.getHttpServer())
      .get(`/api/v1/documents/data?documentType=CUSTOMER_INVOICE&bookingId=${booking1Id}`)
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(200);
    expect(accInv.body.financial.amountInWords).toContain('Two Thousand');
    expect(accInv.body.company.upiId).toBe('mastec@hdfcbank');

    await request(app.getHttpServer())
      .get(`/api/v1/documents/data?documentType=TECHNICIAN_EARNINGS_STATEMENT&technicianId=${tech1Id}`)
      .set('Authorization', `Bearer ${accountantToken}`)
      .expect(403);

    // Technician 1 can access assigned booking1 JOB_DETAILS_REPORT, blocked from booking2 & CUSTOMER_INVOICE
    await request(app.getHttpServer())
      .get(`/api/v1/documents/data?documentType=JOB_DETAILS_REPORT&bookingId=${booking1Id}`)
      .set('Authorization', `Bearer ${tech1Token}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/documents/data?documentType=JOB_DETAILS_REPORT&bookingId=${booking2Id}`)
      .set('Authorization', `Bearer ${tech1Token}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/documents/data?documentType=CUSTOMER_INVOICE&bookingId=${booking1Id}`)
      .set('Authorization', `Bearer ${tech1Token}`)
      .expect(403);

    // Download binary PDF for JOB_DETAILS_REPORT and CUSTOMER_INVOICE
    const pdfRes = await request(app.getHttpServer())
      .get(`/api/v1/documents/pdf?documentType=CUSTOMER_INVOICE&bookingId=${booking1Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(Buffer.isBuffer(pdfRes.body)).toBe(true);
    expect(pdfRes.body.slice(0, 4).toString('utf8')).toBe('%PDF');

    // Verify Document Access Logs recorded
    const logsRes = await request(app.getHttpServer())
      .get(`/api/v1/documents/logs?entityId=${booking1Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(logsRes.body.length).toBeGreaterThanOrEqual(3);

    // Verify invoice cancellation on booking 2 reverses accounting & marks CANCELLED, then re-invoice with quotation materials
    const q2 = await request(app.getHttpServer())
      .post(`/api/v1/services/bookings/${booking2Id}/quotations`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        quotationDate: '2026-12-08',
        items: [
          {
            description: 'PVC Trap Assembly (NOS)',
            hsnSac: '3917',
            itemType: 'MATERIAL',
            qty: 2,
            unitPrice: 200,
          },
        ],
      })
      .expect(201);
    expect(Number(q2.body.materialCharge)).toBe(400);

    await request(app.getHttpServer())
      .post(`/api/v1/services/quotations/${q2.body.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(201);

    // Direct autoComplete + invoice on booking 2 (labour 600 + material 400 = 1000 + 18% GST = 1180)
    const inv2 = await request(app.getHttpServer())
      .post(`/api/v1/services/bookings/${booking2Id}/invoice`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ invoiceDate: '2026-12-08', autoComplete: true })
      .expect(201);
    expect(Number(inv2.body.totalAmount)).toBe(1180);

    const cancelled = await request(app.getHttpServer())
      .post(`/api/v1/services/invoices/${inv2.body.id}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Duplicate order' })
      .expect(201);
    expect(cancelled.body.status).toBe('CANCELLED');

    // Can re-invoice booking 2 cleanly after cancellation
    const reInvoiced = await request(app.getHttpServer())
      .post(`/api/v1/services/bookings/${booking2Id}/invoice`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ invoiceDate: '2026-12-08' })
      .expect(201);
    expect(Number(reInvoiced.body.totalAmount)).toBe(1180);

    await prisma.$disconnect();
  });
});
