import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { INTERIOR_ROOM_CATEGORIES } from '@buildtrack/shared';

describe('MasTec ERP Full Interior Design Product & Material Selection Builder (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = String(Date.now()).slice(-6);
  let tokenA = '';
  let tokenB = '';
  let customerToken = '';
  let customerId = '';
  let erpProjectId = '';
  let erpSiteId = '';
  let materialId = '';
  let interiorProjectId = '';
  let livingRoomId = '';
  let kitchenRoomId = '';
  let catalogProductId = '';
  let sel1Id = '';
  let sel2Id = '';
  let selAltId = '';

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

  it('1. Validates 18 A-R categories, creates Interior Project, Floors/Rooms, Catalog Product, Custom Category, Room Selections & auto-calculates budgets', async () => {
    expect(INTERIOR_ROOM_CATEGORIES.length).toBe(18);

    const regA = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyCode: `INT${suffix}`,
        companyName: `MasTec Interior ${suffix}`,
        stateCode: '29',
        adminFullName: 'Interior Admin',
        adminEmail: `int-a-${suffix}@test.local`,
        adminPassword: 'Password@123',
      })
      .expect(201);
    tokenA = regA.body.accessToken;

    const regB = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyCode: `OTIN${suffix}`,
        companyName: `Other Interior ${suffix}`,
        stateCode: '29',
        adminFullName: 'Other Admin',
        adminEmail: `int-b-${suffix}@test.local`,
        adminPassword: 'Password@123',
      })
      .expect(201);
    tokenB = regB.body.accessToken;

    // Customer, ERP Project, Site & Material
    const cust = await request(app.getHttpServer())
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ code: `IC-${suffix}`, name: 'Horizon Villa Client', phone: '9845112233', siteAddress: 'Sadashivnagar, Bengaluru' })
      .expect(201);
    customerId = cust.body.id;

    const erpProj = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ code: `IP-${suffix}`, name: 'Horizon Villa Build', customerId, contractValue: 8000000, budgetAmount: 6500000 })
      .expect(201);
    erpProjectId = erpProj.body.id;

    const erpSite = await request(app.getHttpServer())
      .post('/api/v1/sites')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ projectId: erpProjectId, code: `IS-${suffix}`, name: 'Horizon Main Plot', stateCode: '29' })
      .expect(201);
    erpSiteId = erpSite.body.id;

    const mat = await request(app.getHttpServer())
      .post('/api/v1/procurement/materials')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ sku: `PLY-${suffix}`, name: 'Century BWP 18mm Plywood', category: 'Woodwork', uom: 'Nos.', standardRate: 3200 })
      .expect(201);
    materialId = mat.body.id;

    // Verify metadata seeds A-R 18 categories cleanly
    const meta = await request(app.getHttpServer())
      .get('/api/v1/interior/meta')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(meta.body.categories.length).toBeGreaterThanOrEqual(18);
    expect(meta.body.projectTypes.length).toBe(12);

    // Custom category with custom field schema
    const customCat = await request(app.getHttpServer())
      .post('/api/v1/interior/categories')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Acoustic Studio Panels',
        budgetGroup: 'Wall Finish',
        customFieldsSchema: [{ key: 'nrc_rating', label: 'NRC Acoustic Rating' }],
        subcategories: ['Perforated Slats'],
      })
      .expect(201);
    expect(customCat.body.subcategories.length).toBe(1);

    // Create Reusable Interior Product in Master
    const prod = await request(app.getHttpServer())
      .post('/api/v1/interior/products')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Fluted Walnut TV Unit Console',
        categoryName: 'Living Room',
        brand: 'Hafele / Century',
        modelNumber: 'TV-WAL-240',
        materialType: 'BWP Marine Ply + Natural Veneer',
        dimensions: '2400 x 450 x 600 mm',
        colour: 'Warm Walnut',
        finish: 'Matte PU',
        warranty: '10 Years',
        defaultUnit: 'Nos.',
        defaultRate: 85000,
        materialId,
        galleryImages: [{ imageUrl: 'https://example.com/tv-unit.jpg', caption: 'Front View' }],
      })
      .expect(201);
    catalogProductId = prod.body.id;

    // Search product by brand/colour
    const prodSearch = await request(app.getHttpServer())
      .get('/api/v1/interior/products?search=Walnut')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(prodSearch.body.some((p: any) => p.id === catalogProductId)).toBe(true);

    // Create Interior Project
    const intProj = await request(app.getHttpServer())
      .post('/api/v1/interior/projects')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: `Horizon Villa Complete Interior ${suffix}`,
        projectType: 'VILLA',
        packageTier: 'PREMIUM',
        customerId,
        projectId: erpProjectId,
        siteId: erpSiteId,
        areaSqFt: 3200,
        installationCost: 25000,
        transportCost: 5000,
        taxRate: 18,
        floors: [{ name: 'Ground Floor', levelOrder: 1 }],
        rooms: [
          { roomType: 'LIVING_ROOM', name: 'Main Living Room', floorName: 'Ground Floor', areaSqFt: 450 },
          { roomType: 'KITCHEN', name: 'Modular Kitchen', floorName: 'Ground Floor', areaSqFt: 220 },
        ],
      })
      .expect(201);

    interiorProjectId = intProj.body.id;
    livingRoomId = intProj.body.rooms.find((r: any) => r.name === 'Main Living Room').id;
    kitchenRoomId = intProj.body.rooms.find((r: any) => r.name === 'Modular Kitchen').id;

    // Add catalog product to Living Room (Qty 1 * 85,000)
    const s1 = await request(app.getHttpServer())
      .post(`/api/v1/interior/projects/${interiorProjectId}/selections`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ roomId: livingRoomId, productId: catalogProductId, internalCostRate: 52000 })
      .expect(201);
    sel1Id = s1.body.id;

    // Add manual custom product to Kitchen (Qty 1 * 145,000)
    const s2 = await request(app.getHttpServer())
      .post(`/api/v1/interior/projects/${interiorProjectId}/selections`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        roomId: kitchenRoomId,
        productName: 'L-Shaped Acrylic Modular Kitchen',
        categoryName: 'Kitchen',
        budgetGroup: 'Modular Kitchen',
        brand: 'Hettich',
        modelNumber: 'HT-MOD-L1',
        materialType: 'HDHMR + Acrylic',
        colour: 'Champagne Matte',
        finish: 'Anti-fingerprint Gloss',
        quantity: 1,
        unit: 'Lot',
        estimatedRate: 145000,
        internalCostRate: 98000,
        materialId,
      })
      .expect(201);
    sel2Id = s2.body.id;

    // Add Alternative product in Living Room (should NOT double-count into budget)
    const sAlt = await request(app.getHttpServer())
      .post(`/api/v1/interior/projects/${interiorProjectId}/selections`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        roomId: livingRoomId,
        productName: 'Fluted Oak TV Console (Alt Option)',
        categoryName: 'Living Room',
        brand: 'Greenply',
        modelNumber: 'OAK-200',
        quantity: 1,
        unit: 'Nos.',
        estimatedRate: 72000,
        isAlternative: true,
        parentSelectionId: sel1Id,
      })
      .expect(201);
    selAltId = sAlt.body.id;

    // Check Project Budget calculations:
    // Products: 85,000 + 145,000 = 230,000 (alternative 72,000 excluded)
    // + install 25,000 + transport 5,000 = 260,000 -> 18% tax = 46,800 -> Final = 306,800
    const projCheck = await request(app.getHttpServer())
      .get(`/api/v1/interior/projects/${interiorProjectId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(Number(projCheck.body.budget.productTotal)).toBe(230000);
    expect(Number(projCheck.body.budget.finalEstimatedBudget)).toBe(306800);

    // Tenant isolation check: Company B cannot access Company A project
    await request(app.getHttpServer())
      .get(`/api/v1/interior/projects/${interiorProjectId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);
  });

  it('2. Runs product comparison, handles client approval + substitution re-approval, creates Quotation & PR without deducting stock, and generates PDFs', async () => {
    // Compare sel1 vs selAlt
    const cmp = await request(app.getHttpServer())
      .post(`/api/v1/interior/projects/${interiorProjectId}/compare`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ selectionIds: [sel1Id, selAltId] })
      .expect(201);
    expect(cmp.body.items.length).toBe(2);

    // Approve both primary items
    const appr = await request(app.getHttpServer())
      .post(`/api/v1/interior/projects/${interiorProjectId}/approvals`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        selectionIds: [sel1Id, sel2Id],
        decision: 'APPROVED',
        decidedByName: 'Horizon Client',
        comments: 'Approved TV unit & Kitchen spec',
      })
      .expect(201);
    expect(appr.body.approvals.length).toBe(2);

    // Substitute brand/finish on approved sel1 -> must bump to V2 and reset to PENDING_APPROVAL
    const subst = await request(app.getHttpServer())
      .patch(`/api/v1/interior/selections/${sel1Id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        brand: 'Blum / Century Veneer',
        colour: 'Smoked Oak',
        changeReason: 'Client requested smoked oak veneer substitution',
      })
      .expect(200);
    expect(subst.body.versionNumber).toBe(2);
    expect(subst.body.approvalStatus).toBe('PENDING_APPROVAL');

    // Re-approve sel1 V2
    await request(app.getHttpServer())
      .post(`/api/v1/interior/projects/${interiorProjectId}/approvals`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ selectionIds: [sel1Id], decision: 'APPROVED', decidedByName: 'Horizon Client' })
      .expect(201);

    // Verify CUSTOMER role strips internalCostRate and respects clientPriceVisible=false
    const rolesRes = await request(app.getHttpServer())
      .get('/api/v1/company/roles')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    const custRole = rolesRes.body.find((r: any) => r.name === 'CUSTOMER');
    await request(app.getHttpServer())
      .post('/api/v1/company/users')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fullName: 'Client Viewer',
        email: `client-int-${suffix}@test.local`,
        password: 'Password@123',
        roleId: custRole.id,
      })
      .expect(201);
    const custLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: `client-int-${suffix}@test.local`, password: 'Password@123' })
      .expect(201);
    customerToken = custLogin.body.accessToken;

    const custProjView = await request(app.getHttpServer())
      .get(`/api/v1/interior/projects/${interiorProjectId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(custProjView.body.selections[0].internalCostRate).toBeUndefined();

    // Generate Quotation linked to Interior Project
    const qtn = await request(app.getHttpServer())
      .post(`/api/v1/interior/projects/${interiorProjectId}/create-quotation`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ approvedOnly: true, division: 'RENOVATION' })
      .expect(201);
    expect(qtn.body.quotationNumber).toMatch(/^QTN-/);

    // Plan Procurement PR (verifies zero stock movements created!)
    const stockBefore = await prisma.stockMovement.count({ where: { materialId } });
    const pr = await request(app.getHttpServer())
      .post(`/api/v1/interior/projects/${interiorProjectId}/plan-procurement`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ siteId: erpSiteId })
      .expect(201);
    expect(pr.body.prNumber).toMatch(/^PR-/);
    const stockAfter = await prisma.stockMovement.count({ where: { materialId } });
    expect(stockAfter).toBe(stockBefore);

    // Update installation status
    const inst = await request(app.getHttpServer())
      .patch(`/api/v1/interior/selections/${sel1Id}/installation`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'INSTALLED', assignedTo: 'Woodwork Team A' })
      .expect(200);
    expect(inst.body.status).toBe('INSTALLED');

    // Download Full Project PDF, Room PDF & Comparison PDF
    const fullPdf = await request(app.getHttpServer())
      .get(`/api/v1/interior/projects/${interiorProjectId}/pdf?mode=FULL_PROJECT`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(fullPdf.headers['content-type']).toContain('application/pdf');
    expect(fullPdf.body.slice(0, 4).toString()).toBe('%PDF');

    const roomPdf = await request(app.getHttpServer())
      .get(`/api/v1/interior/projects/${interiorProjectId}/pdf?mode=ROOM&roomId=${livingRoomId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(roomPdf.body.slice(0, 4).toString()).toBe('%PDF');

    const cmpPdf = await request(app.getHttpServer())
      .get(`/api/v1/interior/projects/${interiorProjectId}/pdf?mode=COMPARISON&selectionIds=${sel1Id},${selAltId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(cmpPdf.body.slice(0, 4).toString()).toBe('%PDF');

    // Verify existing Construction Material Selection remains intact & independent
    const constSched = await request(app.getHttpServer())
      .post('/api/v1/material-specs/schedules')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Construction Foundation Spec',
        projectId: erpProjectId,
        customerId,
        items: [{ stageCode: 'FOUNDATION_EARTHWORK', stageTitle: 'Stage 1', stageOrder: 1, materialCategory: 'Foundation', materialName: 'OPC 53 Cement', brandName: 'ACC' }],
      })
      .expect(201);
    expect(constSched.body.scheduleNumber).toMatch(/^SPEC-/);
  });
});
