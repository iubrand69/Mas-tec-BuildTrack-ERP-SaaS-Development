import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { runConstructionCalculator } from '@buildtrack/shared';
import * as XLSX from 'xlsx';

describe('MasTec ERP Construction Material Calculator & BOQ (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = String(Date.now()).slice(-6);
  let tokenA = '';
  let tokenB = '';
  let companyAId = '';
  let projectId = '';
  let siteId = '';
  let cementMatId = '';
  let calc1Id = '';
  let calc2Id = '';
  let boqId = '';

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

  it('1. Verifies centralized formula engine (Wall openings 160-45=115, Blockwork, Steel D^2/162, Staircase NBC warning)', () => {
    // Exact Wall example from PRD: 16ft x 10ft wall - Window(4ft x 6ft) - Door(36in x 7ft) = 115 sq.ft
    const wallOut = runConstructionCalculator('WALL', {
      wallLength: 16,
      wallHeight: 10,
      wallThickness: 6,
      unit: 'FEET',
      thicknessUnit: 'INCH',
      wallType: 'BLOCK',
      masonryLength: 9,
      masonryHeight: 7,
      unitDimUnit: 'INCH',
      jointThicknessMm: 10,
      mortarRatio: '1:6',
      wastagePercent: 5,
      openings: [
        { type: 'WINDOW', width: 4, widthUnit: 'FEET', height: 6, heightUnit: 'FEET', quantity: 1 },
        { type: 'DOOR', width: 36, widthUnit: 'INCH', height: 7, heightUnit: 'FEET', quantity: 1 },
      ],
    });
    expect(wallOut.summary.grossWallAreaSqFt).toBe(160);
    expect(wallOut.summary.totalOpeningsSqFt).toBe(45);
    expect(wallOut.summary.netWallAreaSqFt).toBe(115);
    expect(wallOut.openingsBreakdown?.length).toBe(2);

    // Blockwork exact joint-volume check & whole-block rounding
    const blkOut = runConstructionCalculator('BLOCKWORK', {
      blockType: 'HOLLOW_CONCRETE',
      blockLength: 9,
      blockHeight: 7,
      blockThickness: 6,
      blockUnit: 'INCH',
      wallThickness: 6,
      wallThicknessUnit: 'INCH',
      mortarJoint: 10,
      jointUnit: 'MM',
      voidPercent: 35,
      netWallArea: 115,
      wastagePercent: 5,
    });
    expect(Number(blkOut.summary.totalBlocksRequired)).toBeGreaterThan(200);
    expect(Number(blkOut.summary.wetMortarVolumeCuM)).toBeGreaterThan(0);

    // Steel D^2 / 162 check
    const steelOut = runConstructionCalculator('STEEL', {
      wastagePercent: 0,
      bars: [{ elementType: 'BEAM', diameterMm: 16, length: 10, unit: 'METRE', count: 5 }],
    });
    // 16^2 / 162 = 1.5802 kg/m * 50m = 79.01 kg
    expect(Number(steelOut.summary.totalWeightKg)).toBeCloseTo(79.01, 1);

    // Staircase code warning check when riser > 190mm
    const stairOut = runConstructionCalculator('STAIRCASE', {
      unit: 'FEET',
      floorToFloorHeight: 10,
      stairWidth: 3.5,
      riserHeightMm: 220,
      treadDepthMm: 200,
      numberOfFlights: 1,
    });
    expect(stairOut.warnings.length).toBeGreaterThan(0);
  });

  it('2. Registers company, seeds project/site/material/stock, saves versioned calculations & enforces tenant isolation', async () => {
    const regA = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyCode: `CALC${suffix}`,
        companyName: `MasTec Calc ${suffix}`,
        stateCode: '27',
        adminFullName: 'Calc Admin',
        adminEmail: `calc-a-${suffix}@test.local`,
        adminPassword: 'Password@123',
      })
      .expect(201);
    tokenA = regA.body.accessToken;
    companyAId = regA.body.user.companyId;

    const regB = await request(app.getHttpServer())
      .post('/api/v1/auth/register-company')
      .send({
        companyCode: `OTHC${suffix}`,
        companyName: `Other Calc ${suffix}`,
        stateCode: '27',
        adminFullName: 'Other Admin',
        adminEmail: `calc-b-${suffix}@test.local`,
        adminPassword: 'Password@123',
      })
      .expect(201);
    tokenB = regB.body.accessToken;

    const prj = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ code: `P-${suffix}`, name: 'Calc Test Building' })
      .expect(201);
    projectId = prj.body.id;

    const site = await request(app.getHttpServer())
      .post('/api/v1/sites')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ projectId, code: `S-${suffix}`, name: 'Site A' })
      .expect(201);
    siteId = site.body.id;

    const mat = await request(app.getHttpServer())
      .post('/api/v1/procurement/materials')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ sku: `CEM-${suffix}`, name: 'Cement 50kg', category: 'Cement', uom: 'BAG', standardRate: 400 })
      .expect(201);
    cementMatId = mat.body.id;

    // Seed 35 bags in stock via purchase (to verify Required 100 - Stock 35 = Shortage 65 logic)
    const sup = await request(app.getHttpServer())
      .post('/api/v1/procurement/suppliers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ code: `SUP-${suffix}`, name: 'Test Cement Supplier', stateCode: '27' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/site-materials/purchases')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        purchaseDate: '2026-12-09',
        siteId,
        supplierId: sup.body.id,
        purchaseRoute: 'SITE',
        items: [{ materialId: cementMatId, quantity: 35, purchaseRate: 400, gstRate: 18 }],
      })
      .expect(201);

    // Save Custom calculation for 100 Bags Cement + Wall calculation
    const c1 = await request(app.getHttpServer())
      .post('/api/v1/calculator/calculations')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Bedroom Wall W-001',
        calculatorType: 'WALL',
        projectId,
        siteId,
        floorName: 'Ground Floor',
        roomName: 'Bedroom',
        wallReference: 'W-001',
        inputs: {
          wallLength: 16,
          wallHeight: 10,
          wallThickness: 6,
          unit: 'FEET',
          thicknessUnit: 'INCH',
          openings: [
            { type: 'WINDOW', width: 4, widthUnit: 'FEET', height: 6, heightUnit: 'FEET', quantity: 1 },
            { type: 'DOOR', width: 36, widthUnit: 'INCH', height: 7, heightUnit: 'FEET', quantity: 1 },
          ],
        },
        overrides: {
          labour: [{ trade: 'Mason', workers: 2, dailyWage: 900, days: 2 }],
        },
      })
      .expect(201);
    calc1Id = c1.body.id;
    expect(c1.body.resultsSummary.netWallAreaSqFt).toBe(115);

    // Edit calculation -> creates V2
    const c1v2 = await request(app.getHttpServer())
      .patch(`/api/v1/calculator/calculations/${calc1Id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ changeNote: 'Updated GST', overrides: { gstPercent: 18 } })
      .expect(200);
    expect(c1v2.body.versionNumber).toBe(2);

    // Approve V2 -> cannot delete approved calc
    await request(app.getHttpServer())
      .post(`/api/v1/calculator/calculations/${calc1Id}/approve`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);

    await request(app.getHttpServer())
      .delete(`/api/v1/calculator/calculations/${calc1Id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(400);

    // Tenant B isolation check
    await request(app.getHttpServer())
      .get(`/api/v1/calculator/calculations/${calc1Id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    // Save 2nd calc requiring 100 Bags of linked Cement 50kg
    const c2 = await request(app.getHttpServer())
      .post('/api/v1/calculator/calculations')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Footing Cement 100 Bags',
        calculatorType: 'CUSTOM',
        projectId,
        siteId,
        inputs: {
          customItems: [
            { key: 'cem', itemName: 'Cement 50kg', unit: 'BAG', baseQuantity: 100, wastagePercent: 0, rate: 400, materialId: cementMatId },
          ],
        },
      })
      .expect(201);
    calc2Id = c2.body.id;
  });

  it('3. Generates deduplicated BOQ, checks Inventory Shortage (100 req - 35 stock = 65 shortage without deducting stock), creates PR & PDFs', async () => {
    const boqRes = await request(app.getHttpServer())
      .post('/api/v1/calculator/boqs')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Combined BOQ Test',
        projectId,
        siteId,
        calculationIds: [calc2Id],
      })
      .expect(201);
    boqId = boqRes.body.id;

    // Adding duplicate calculation must throw ConflictException (409)
    await request(app.getHttpServer())
      .post(`/api/v1/calculator/boqs/${boqId}/add-calculations`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ calculationIds: [calc2Id] })
      .expect(409);

    // Check Inventory Shortage: Required 100 Bags, Available 35 Bags => Shortage 65 Bags!
    const stockCheck = await request(app.getHttpServer())
      .get(`/api/v1/calculator/boqs/${boqId}/inventory-check?siteId=${siteId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    const cemLine = stockCheck.body.lines.find((l: any) => l.materialId === cementMatId);
    expect(cemLine.requiredQty).toBe(100);
    expect(cemLine.availableStock).toBe(35);
    expect(cemLine.shortageQty).toBe(65);

    // Verify stock was NOT deducted by the inventory check
    const bal = await prisma.inventoryBalance.findFirst({
      where: { companyId: companyAId, materialId: cementMatId },
    });
    expect(Number(bal?.quantityOnHand)).toBe(35);

    // Create Purchase Requisition directly from BOQ shortage (65 bags)
    const pr = await request(app.getHttpServer())
      .post(`/api/v1/calculator/boqs/${boqId}/create-pr`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ siteId, onlyShortage: true })
      .expect(201);
    expect(Number(pr.body.items[0].quantity)).toBe(65);

    // PDF downloads work cleanly
    const calcPdf = await request(app.getHttpServer())
      .get(`/api/v1/calculator/calculations/${calc1Id}/pdf`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(calcPdf.headers['content-type']).toContain('application/pdf');

    const boqPdf = await request(app.getHttpServer())
      .get(`/api/v1/calculator/boqs/${boqId}/pdf`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(boqPdf.headers['content-type']).toContain('application/pdf');
  });

  it('4. Tests 7 new calculators, Section 17 exact Blockwork values (~251 blocks), Construction Estimate deduplication, Excel Import & 13 Reports', async () => {
    // Section 17 Blockwork exact verification
    const bw17 = runConstructionCalculator('BLOCKWORK', {
      wallLength: 16,
      wallHeight: 10,
      wallUnit: 'FEET',
      openings: [
        { type: 'WINDOW', width: 4, widthUnit: 'FEET', height: 6, heightUnit: 'FEET', quantity: 1 },
        { type: 'DOOR', width: 36, widthUnit: 'INCH', height: 7, heightUnit: 'FEET', quantity: 1 },
      ],
      blockType: 'SOLID_CONCRETE',
      blockLength: 9,
      blockHeight: 7,
      blockThickness: 6,
      blockUnit: 'INCH',
      wallThickness: 6,
      wallThicknessUnit: 'INCH',
      mortarJoint: 10,
      jointUnit: 'MM',
      mortarRatio: '1:6',
      wastagePercent: 5,
    });
    expect(bw17.summary.grossWallAreaSqFt).toBe(160);
    expect(bw17.summary.totalOpeningsSqFt).toBe(45);
    expect(bw17.summary.netWallAreaSqFt).toBe(115);
    expect(Number(bw17.summary.totalBlocksRequired)).toBe(251);
    expect(Number(bw17.summary.cementBags)).toBeGreaterThan(0.75);
    expect(Number(bw17.summary.cementBags)).toBeLessThan(1.0);

    // New 7 Calculators sanity checks
    expect(runConstructionCalculator('STONE_MASONRY', { wallLength: 20, wallHeight: 6, unit: 'FEET', stoneType: 'SIZE_STONE' }).materials.length).toBeGreaterThanOrEqual(3);
    expect(runConstructionCalculator('RCC', { length: 15, width: 10, depth: 0.75, unit: 'FEET', concreteGrade: 'M20' }).materials.length).toBeGreaterThanOrEqual(4);
    expect(runConstructionCalculator('BEAM', { spanLength: 16, beamWidthIn: 9, beamDepthIn: 18, beamCount: 4 }).materials.length).toBeGreaterThanOrEqual(4);
    expect(runConstructionCalculator('COLUMN', { columnHeight: 10.5, columnWidthIn: 9, columnDepthIn: 15, columnCount: 6 }).materials.length).toBeGreaterThanOrEqual(4);
    expect(runConstructionCalculator('TILE', { length: 25, width: 18, tileLength: 2, tileWidth: 2 }).materials.length).toBe(3);
    expect(runConstructionCalculator('PLUMBING', { bathroomCount: 2, kitchenCount: 1, floors: 1 }).materials.length).toBe(4);
    expect(runConstructionCalculator('ELECTRICAL', { builtUpAreaSqFt: 1000, lightPoints: 18, powerPoints: 9 }).materials.length).toBe(4);

    // Construction Estimate Builder + Add Calculation + Duplicate Guard + PR + PDF
    const estRes = await request(app.getHttpServer())
      .post('/api/v1/calculator/estimates')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Shireen Manzil E2E Estimate',
        estimateType: 'NEW_CONSTRUCTION',
        clientName: 'Shireen Manzil Owner',
        projectId,
        siteId,
        calculationIds: [calc1Id],
        gstPercent: 0,
      })
      .expect(201);
    const estId = estRes.body.id;

    // Duplicate calculation prevention (409)
    await request(app.getHttpServer())
      .post(`/api/v1/calculator/estimates/${estId}/add-calculation`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ calculationId: calc1Id })
      .expect(409);

    // Add 2nd calculation (100 Bags cement) -> Check Shortage -> Create PR -> Approve -> PDF
    await request(app.getHttpServer())
      .post(`/api/v1/calculator/estimates/${estId}/add-calculation`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ calculationId: calc2Id })
      .expect(201);

    const estStock = await request(app.getHttpServer())
      .get(`/api/v1/calculator/estimates/${estId}/inventory-check?siteId=${siteId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    const estCem = estStock.body.lines.find((l: any) => l.materialId === cementMatId);
    expect(estCem.shortageQty).toBe(65);

    const estPr = await request(app.getHttpServer())
      .post(`/api/v1/calculator/estimates/${estId}/create-pr`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ siteId, onlyShortage: true })
      .expect(201);
    expect(estPr.body.items.length).toBeGreaterThan(0);

    await request(app.getHttpServer())
      .post(`/api/v1/calculator/estimates/${estId}/approve`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);

    const estPdf = await request(app.getHttpServer())
      .get(`/api/v1/calculator/estimates/${estId}/pdf`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(estPdf.headers['content-type']).toContain('application/pdf');

    // Excel Estimation Import Preview & Confirm (matching Shireen Manzil structure + warnings)
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['PROPOSED ESTIMATE OF SHIREEN MANZIL', null, null, null, null, null],
      ['SL.NO.', 'NAME OF WORK', 'QTY.', 'UNIT', 'RATE', 'AMOUNT'],
      ['1', 'Earthwork excavation KSRB 2.1.1 (G.F)', 100, 'CMT', 350, 35000],
      ['2', 'Brick masonry First Floor (F.F) Cement 50kg', 50, 'BAG', 400, 20000],
      ['9', 'Wood work doors KSRB 9.2 (Duplicate Sl check)', null, 'SMT', 2500, 12500],
      ['9', 'Another item sharing Sl 9', 10, 'NOS', 500, 5000],
      ['7%', 'Add 7% towards Water Supply & Sanitary Works', null, 'L.S', null, 5075],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const b64 = (XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer).toString('base64');

    const preview = await request(app.getHttpServer())
      .post('/api/v1/calculator/estimates/excel-preview')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ filename: 'shireen_test.xlsx', fileBase64: b64 })
      .expect(201);

    expect(preview.body.detectedTitle).toContain('SHIREEN MANZIL');
    expect(preview.body.warnings.length).toBeGreaterThanOrEqual(2); // missing qty + duplicate Sl 9
    expect(preview.body.items.some((i: any) => i.floorName === 'Ground Floor')).toBe(true);
    expect(preview.body.items.some((i: any) => i.floorName === 'First Floor')).toBe(true);
    expect(preview.body.items.some((i: any) => i.isPercentageItem && i.percentageValue === 7)).toBe(true);

    const imported = await request(app.getHttpServer())
      .post('/api/v1/calculator/estimates/excel-import')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        filename: 'shireen_test.xlsx',
        fileBase64: b64,
        projectId,
        siteId,
      })
      .expect(201);
    expect(imported.body.items.length).toBe(5);

    // Verify all 13 Report types respond 200
    const reportTypes = [
      'MATERIAL_QUANTITY',
      'WALL_WISE',
      'FLOOR_WISE_BOQ',
      'PROJECT_MATERIAL_ESTIMATE',
      'CEMENT_REQUIREMENT',
      'SAND_REQUIREMENT',
      'MASONRY_REQUIREMENT',
      'STEEL_REQUIREMENT',
      'LABOUR_COST',
      'MATERIAL_COST',
      'ESTIMATED_VS_ACTUAL',
      'MATERIAL_SHORTAGE',
      'COMPLETE_PROJECT_ESTIMATE',
    ];
    for (const rt of reportTypes) {
      const rep = await request(app.getHttpServer())
        .get(`/api/v1/calculator/reports?type=${rt}&projectId=${projectId}&siteId=${siteId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(200);
      expect(rep.body.reportType).toBe(rt);
      expect(Array.isArray(rep.body.rows)).toBe(true);
    }
  });

  it('5. Tests Work Item Detail Drawer backend: edit Earthwork preserving ID & KSRB, totalRate=mat+lab+eq, GST-included no-double-tax, duplicate & delete with approved audit log', async () => {
    const estRes = await request(app.getHttpServer())
      .post('/api/v1/calculator/estimates')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Clickable Work Item Detail Test',
        projectId,
        siteId,
        items: [
          {
            slNo: '1',
            ksrbCode: 'KSRB 2-1',
            workCategory: 'Earthwork Excavation',
            floorName: 'Ground Floor',
            nameOfWork: 'Earth work excavation for ordinary soil up to 1.5m depth.',
            fullDescription: 'Earth work excavation for the Removing of excavated earth to administrative not exceeding 50m. With lift up to 1.5m Initial lifts from ordinary soil.',
            quantity: 35.74,
            unit: 'CMT',
            materialRate: 0,
            labourRate: 500,
            equipmentRate: 200,
          },
          {
            slNo: '2',
            ksrbCode: 'KSRB 4.2.2',
            workCategory: 'RCC Work',
            floorName: 'First Floor',
            nameOfWork: 'Providing and laying RCC M20 for beams and slabs.',
            quantity: 12,
            unit: 'CMT',
            materialRate: 5500,
            labourRate: 1500,
            equipmentRate: 500,
          },
        ],
      })
      .expect(201);

    const eId = estRes.body.id;
    const item1 = estRes.body.items[0];
    const item2 = estRes.body.items[1];
    expect(Number(item1.rate)).toBe(700);
    expect(Number(item1.amount)).toBe(25018);
    expect(Number(estRes.body.grandTotal)).toBe(25018 + 12 * 7500);

    // Edit item 1 using DIMENSIONS + GST Included (must NOT double-apply GST or lose item1.id / KSRB 2-1)
    const edited = await request(app.getHttpServer())
      .patch(`/api/v1/calculator/estimates/${eId}/items/${item1.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        measurementMethod: 'DIMENSIONS',
        dimLength: 10,
        dimWidth: 4,
        dimHeight: 1.5,
        dimCount: 1,
        materialRate: 100,
        labourRate: 450,
        equipmentRate: 150,
        gstPercent: 18,
        gstIncludedInRate: true,
      })
      .expect(200);

    const updated1 = edited.body.items.find((x: any) => x.id === item1.id);
    expect(updated1).toBeTruthy();
    expect(updated1.ksrbCode).toBe('KSRB 2-1');
    expect(Number(updated1.quantity)).toBe(60); // 10 * 4 * 1.5 * 1
    expect(Number(updated1.rate)).toBe(700); // 100 + 450 + 150
    expect(Number(updated1.amount)).toBe(42000);
    expect(Number(updated1.finalAmount)).toBe(42000); // GST included -> NOT double-applied!
    expect(Number(edited.body.items[1].id ? edited.body.grandTotal : 0)).toBe(42000 + 12 * 7500);

    // Approve estimate, modify RCC item -> verify audit trail recorded APPROVED_ITEM_MODIFIED
    await request(app.getHttpServer())
      .post(`/api/v1/calculator/estimates/${eId}/approve`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/calculator/estimates/${eId}/items/${item2.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ quantity: 10 })
      .expect(200);

    const auditEntry = await prisma.auditLog.findFirst({
      where: { companyId: companyAId, entityId: item2.id, action: 'APPROVED_ITEM_MODIFIED' },
    });
    expect(auditEntry).toBeTruthy();

    // Duplicate & Delete item
    const dupRes = await request(app.getHttpServer())
      .post(`/api/v1/calculator/estimates/${eId}/items/${item2.id}/duplicate`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);
    expect(dupRes.body.items.length).toBe(3);

    const dupItemId = dupRes.body.items[2].id;
    const delRes = await request(app.getHttpServer())
      .delete(`/api/v1/calculator/estimates/${eId}/items/${dupItemId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(delRes.body.items.length).toBe(2);
  });
});
