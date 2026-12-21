import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CALCULATOR_CATALOG,
  CalculatorType,
  ESTIMATE_WORK_CATEGORIES,
  ESTIMATION_UNITS,
  inferWorkCategory,
  KSRB_REFERENCE_ITEMS,
  roundInr,
  roundQty,
  runConstructionCalculator,
} from '@buildtrack/shared';
import * as XLSX from 'xlsx';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';

@Injectable()
export class CalculatorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async nextSeqNumber(
    companyId: string,
    prefix: string,
    countFn: () => Promise<number>,
  ): Promise<string> {
    const yr = new Date().getFullYear();
    const count = await countFn();
    return `${prefix}-${yr}-${String(count + 1).padStart(4, '0')}`;
  }

  async getMeta(companyId: string, siteId?: string) {
    const [
      projects,
      sites,
      materials,
      suppliers,
      customers,
      workers,
      materialRates,
      warehouseBalances,
    ] = await Promise.all([
      this.prisma.project.findMany({
        where: { companyId },
        select: { id: true, code: true, name: true, projectCategory: true, status: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.site.findMany({
        where: { companyId, isActive: true },
        include: {
          project: { select: { id: true, code: true, name: true } },
          warehouse: { select: { id: true, code: true, name: true } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.material.findMany({
        where: { companyId, isActive: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.supplier.findMany({
        where: { companyId, isActive: true },
        select: { id: true, code: true, name: true, phone: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.customer.findMany({
        where: { companyId, isActive: true },
        select: { id: true, code: true, name: true, companyName: true, phone: true, siteAddress: true },
        orderBy: { name: 'asc' },
      }),
        this.prisma.labourWorker.findMany({
          where: { companyId, isActive: true },
          select: {
            id: true,
            code: true,
            fullName: true,
            trade: true,
            wageModel: true,
            baseRate: true,
            overtimeHourlyRate: true,
          },
          orderBy: { trade: 'asc' },
        }),
        this.prisma.calculatorMaterialRate.findMany({
          where: {
            companyId,
            ...(siteId ? { OR: [{ siteId }, { siteId: null }] } : {}),
          },
          include: {
            material: { select: { id: true, sku: true, name: true, category: true, uom: true, gstRate: true } },
            supplier: { select: { id: true, code: true, name: true } },
            site: { select: { id: true, code: true, name: true } },
          },
          orderBy: [{ effectiveDate: 'desc' }, { updatedAt: 'desc' }],
        }),
        this.prisma.inventoryBalance.findMany({
          where: { companyId },
          include: {
            warehouse: { select: { id: true, code: true, name: true, type: true, siteId: true } },
          },
        }),
      ]);

    // Aggregate average daily wage per trade from Labour Master
    const tradeMap = new Map<string, { trade: string; avgDailyWage: number; count: number }>();
    for (const w of workers) {
      const rate = Number(w.baseRate || 0);
      const cur = tradeMap.get(w.trade) || { trade: w.trade, avgDailyWage: 0, count: 0 };
      const nextCount = cur.count + 1;
      cur.avgDailyWage = roundInr((cur.avgDailyWage * cur.count + rate) / nextCount);
      cur.count = nextCount;
      tradeMap.set(w.trade, cur);
    }

    return {
      catalog: CALCULATOR_CATALOG,
      estimationUnits: ESTIMATION_UNITS,
      ksrbReferences: KSRB_REFERENCE_ITEMS,
      workCategories: ESTIMATE_WORK_CATEGORIES,
      projects,
      sites,
      materials,
      suppliers,
      customers,
      workers,
      labourTrades: Array.from(tradeMap.values()),
      materialRates,
      warehouseBalances,
    };
  }

  preview(dto: {
    calculatorType: CalculatorType;
    inputs: Record<string, any>;
    overrides?: Record<string, any>;
  }) {
    return runConstructionCalculator(
      dto.calculatorType,
      dto.inputs || {},
      dto.overrides || {},
    );
  }

  async listCalculations(
    companyId: string,
    filters?: {
      projectId?: string;
      siteId?: string;
      calculatorType?: string;
      status?: string;
      search?: string;
    },
  ) {
    const search = filters?.search?.trim();
    return this.prisma.calculatorCalculation.findMany({
      where: {
        companyId,
        ...(filters?.projectId ? { projectId: filters.projectId } : {}),
        ...(filters?.siteId ? { siteId: filters.siteId } : {}),
        ...(filters?.calculatorType ? { calculatorType: filters.calculatorType } : {}),
        ...(filters?.status ? { status: filters.status as any } : {}),
        ...(search
          ? {
              OR: [
                { calcNumber: { contains: search, mode: 'insensitive' } },
                { title: { contains: search, mode: 'insensitive' } },
                { wallReference: { contains: search, mode: 'insensitive' } },
                { workActivity: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
        _count: { select: { versions: true, boqItems: true } },
      },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async getCalculation(companyId: string, id: string) {
    const calc = await this.prisma.calculatorCalculation.findFirst({
      where: { id, companyId },
      include: {
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
        versions: { orderBy: { versionNumber: 'desc' } },
      },
    });
    if (!calc) throw new NotFoundException('Calculation not found');
    return calc;
  }

  private async resolveSiteAndProject(
    companyId: string,
    projectId?: string | null,
    siteId?: string | null,
  ) {
    let resolvedProjectId = projectId || null;
    let resolvedSiteId = siteId || null;
    if (resolvedSiteId) {
      const s = await this.prisma.site.findFirst({
        where: { id: resolvedSiteId, companyId },
        select: { id: true, projectId: true },
      });
      if (!s) throw new NotFoundException('Selected site not found in company');
      resolvedProjectId = resolvedProjectId || s.projectId;
    } else if (resolvedProjectId) {
      const p = await this.prisma.project.findFirst({
        where: { id: resolvedProjectId, companyId },
        select: { id: true },
      });
      if (!p) throw new NotFoundException('Selected project not found in company');
    }
    return { projectId: resolvedProjectId, siteId: resolvedSiteId };
  }

  async createCalculation(
    companyId: string,
    actorUserId: string,
    dto: {
      title: string;
      calculatorType: CalculatorType;
      language?: string;
      projectId?: string;
      siteId?: string;
      buildingName?: string;
      floorName?: string;
      roomName?: string;
      wallReference?: string;
      workActivity?: string;
      inputs: Record<string, any>;
      overrides?: Record<string, any>;
      notes?: string;
    },
  ) {
    const links = await this.resolveSiteAndProject(companyId, dto.projectId, dto.siteId);
    const out = runConstructionCalculator(
      dto.calculatorType,
      dto.inputs || {},
      dto.overrides || {},
    );

    const calcNumber = await this.nextSeqNumber(companyId, 'CALC', () =>
      this.prisma.calculatorCalculation.count({ where: { companyId } }),
    );

    const created = await this.prisma.$transaction(async (tx) => {
      const rec = await tx.calculatorCalculation.create({
        data: {
          companyId,
          calcNumber,
          title: dto.title.trim(),
          calculatorType: dto.calculatorType,
          language: dto.language || 'en',
          status: 'DRAFT',
          versionNumber: 1,
          projectId: links.projectId,
          siteId: links.siteId,
          buildingName: dto.buildingName?.trim() || null,
          floorName: dto.floorName?.trim() || null,
          roomName: dto.roomName?.trim() || null,
          wallReference: dto.wallReference?.trim() || null,
          workActivity: dto.workActivity?.trim() || null,
          inputs: dto.inputs || {},
          openings: dto.inputs?.openings || [],
          assumptions: out.assumptions,
          resultsSummary: out.summary,
          materialLines: out.materials as any,
          labourLines: out.labour as any,
          otherCost: out.otherCost,
          totalMaterialCost: out.totalMaterialCost,
          totalLabourCost: out.totalLabourCost,
          gstPercent: out.gstPercent,
          gstAmount: out.gstAmount,
          grandTotal: out.grandTotal,
          notes: dto.notes?.trim() || null,
          createdById: actorUserId,
        },
      });

      await tx.calculatorCalculationVersion.create({
        data: {
          calculationId: rec.id,
          versionNumber: 1,
          inputs: dto.inputs || {},
          openings: dto.inputs?.openings || [],
          resultsSummary: out.summary,
          materialLines: out.materials as any,
          labourLines: out.labour as any,
          totalMaterialCost: out.totalMaterialCost,
          totalLabourCost: out.totalLabourCost,
          grandTotal: out.grandTotal,
          changeNote: 'Initial calculation created',
          createdById: actorUserId,
        },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'CalculatorCalculation',
          entityId: rec.id,
          action: 'CREATED',
          afterData: rec,
        },
        tx,
      );

      return rec;
    });

    return { ...created, engineOutput: out };
  }

  async updateCalculation(
    companyId: string,
    actorUserId: string,
    id: string,
    dto: {
      title?: string;
      language?: string;
      projectId?: string | null;
      siteId?: string | null;
      buildingName?: string | null;
      floorName?: string | null;
      roomName?: string | null;
      wallReference?: string | null;
      workActivity?: string | null;
      inputs?: Record<string, any>;
      overrides?: Record<string, any>;
      notes?: string | null;
      changeNote?: string;
    },
  ) {
    const existing = await this.prisma.calculatorCalculation.findFirst({
      where: { id, companyId },
    });
    if (!existing) throw new NotFoundException('Calculation not found');

    const links = await this.resolveSiteAndProject(
      companyId,
      dto.projectId !== undefined ? dto.projectId : existing.projectId,
      dto.siteId !== undefined ? dto.siteId : existing.siteId,
    );

    const nextInputs = dto.inputs ?? (existing.inputs as Record<string, any>);
    const out = runConstructionCalculator(
      existing.calculatorType as CalculatorType,
      nextInputs,
      dto.overrides || {
        labour: (existing.labourLines as any[]) || [],
        otherCost: Number(existing.otherCost || 0),
        gstPercent: Number(existing.gstPercent || 0),
      },
    );

    const nextVersion = existing.versionNumber + 1;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.calculatorCalculation.update({
        where: { id: existing.id },
        data: {
          title: dto.title?.trim() || existing.title,
          language: dto.language || existing.language,
          versionNumber: nextVersion,
          // Preserve approved audit trail: editing an approved calc creates a revised DRAFT version
          status: existing.status === 'APPROVED' ? 'DRAFT' : existing.status,
          projectId: links.projectId,
          siteId: links.siteId,
          buildingName: dto.buildingName !== undefined ? dto.buildingName?.trim() || null : existing.buildingName,
          floorName: dto.floorName !== undefined ? dto.floorName?.trim() || null : existing.floorName,
          roomName: dto.roomName !== undefined ? dto.roomName?.trim() || null : existing.roomName,
          wallReference: dto.wallReference !== undefined ? dto.wallReference?.trim() || null : existing.wallReference,
          workActivity: dto.workActivity !== undefined ? dto.workActivity?.trim() || null : existing.workActivity,
          inputs: nextInputs,
          openings: nextInputs?.openings || [],
          assumptions: out.assumptions,
          resultsSummary: out.summary,
          materialLines: out.materials as any,
          labourLines: out.labour as any,
          otherCost: out.otherCost,
          totalMaterialCost: out.totalMaterialCost,
          totalLabourCost: out.totalLabourCost,
          gstPercent: out.gstPercent,
          gstAmount: out.gstAmount,
          grandTotal: out.grandTotal,
          notes: dto.notes !== undefined ? dto.notes?.trim() || null : existing.notes,
        },
        include: { versions: { orderBy: { versionNumber: 'desc' } } },
      });

      await tx.calculatorCalculationVersion.create({
        data: {
          calculationId: existing.id,
          versionNumber: nextVersion,
          inputs: nextInputs,
          openings: nextInputs?.openings || [],
          resultsSummary: out.summary,
          materialLines: out.materials as any,
          labourLines: out.labour as any,
          totalMaterialCost: out.totalMaterialCost,
          totalLabourCost: out.totalLabourCost,
          grandTotal: out.grandTotal,
          changeNote: dto.changeNote?.trim() || `Updated to version ${nextVersion}`,
          createdById: actorUserId,
        },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'CalculatorCalculation',
          entityId: existing.id,
          action: 'UPDATED',
          beforeData: { versionNumber: existing.versionNumber, grandTotal: existing.grandTotal },
          afterData: { versionNumber: nextVersion, grandTotal: out.grandTotal },
        },
        tx,
      );

      return updated;
    });
  }

  async duplicateCalculation(companyId: string, actorUserId: string, id: string) {
    const src = await this.prisma.calculatorCalculation.findFirst({ where: { id, companyId } });
    if (!src) throw new NotFoundException('Calculation not found');
    return this.createCalculation(companyId, actorUserId, {
      title: `${src.title} (Copy)`,
      calculatorType: src.calculatorType as CalculatorType,
      language: src.language,
      projectId: src.projectId || undefined,
      siteId: src.siteId || undefined,
      buildingName: src.buildingName || undefined,
      floorName: src.floorName || undefined,
      roomName: src.roomName || undefined,
      wallReference: src.wallReference || undefined,
      workActivity: src.workActivity || undefined,
      inputs: src.inputs as Record<string, any>,
      overrides: {
        labour: (src.labourLines as any[]) || [],
        otherCost: Number(src.otherCost || 0),
        gstPercent: Number(src.gstPercent || 0),
      },
      notes: src.notes || undefined,
    });
  }

  async approveCalculation(companyId: string, actorUserId: string, id: string) {
    const existing = await this.prisma.calculatorCalculation.findFirst({ where: { id, companyId } });
    if (!existing) throw new NotFoundException('Calculation not found');
    const updated = await this.prisma.calculatorCalculation.update({
      where: { id: existing.id },
      data: {
        status: 'APPROVED',
        approvedById: actorUserId,
        approvedAt: new Date(),
      },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'CalculatorCalculation',
      entityId: existing.id,
      action: 'APPROVED',
      afterData: { status: 'APPROVED', versionNumber: existing.versionNumber },
    });
    return updated;
  }

  async deleteCalculation(companyId: string, actorUserId: string, id: string) {
    const existing = await this.prisma.calculatorCalculation.findFirst({ where: { id, companyId } });
    if (!existing) throw new NotFoundException('Calculation not found');
    if (existing.status === 'APPROVED') {
      throw new BadRequestException('Approved calculations cannot be deleted; duplicate or revise instead.');
    }
    await this.prisma.calculatorCalculation.delete({ where: { id: existing.id } });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'CalculatorCalculation',
      entityId: existing.id,
      action: 'DELETED_DRAFT',
      beforeData: { calcNumber: existing.calcNumber, title: existing.title },
    });
    return { deleted: true };
  }

  // Material Price Management
  async upsertMaterialRate(
    companyId: string,
    actorUserId: string,
    dto: {
      materialId: string;
      siteId?: string;
      supplierId?: string;
      brand?: string;
      specification?: string;
      localPurchaseRate: number;
      localMarketRate?: number;
      ratePerBag?: number;
      ratePerKg?: number;
      ratePerTonne?: number;
      ratePerCft?: number;
      ratePerCum?: number;
      ratePerSqft?: number;
      ratePerSqm?: number;
      ratePerPiece?: number;
      ratePerLitre?: number;
      gstRate?: number;
      effectiveDate?: string;
    },
  ) {
    const mat = await this.prisma.material.findFirst({ where: { id: dto.materialId, companyId } });
    if (!mat) throw new NotFoundException('Material not found in company');

    const rec = await this.prisma.calculatorMaterialRate.create({
      data: {
        companyId,
        materialId: mat.id,
        siteId: dto.siteId || null,
        supplierId: dto.supplierId || null,
        brand: dto.brand?.trim() || null,
        specification: dto.specification?.trim() || null,
        localPurchaseRate: roundInr(dto.localPurchaseRate),
        localMarketRate: roundInr(dto.localMarketRate || 0),
        ratePerBag: roundInr(dto.ratePerBag || 0),
        ratePerKg: roundInr(dto.ratePerKg || 0),
        ratePerTonne: roundInr(dto.ratePerTonne || 0),
        ratePerCft: roundInr(dto.ratePerCft || 0),
        ratePerCum: roundInr(dto.ratePerCum || 0),
        ratePerSqft: roundInr(dto.ratePerSqft || 0),
        ratePerSqm: roundInr(dto.ratePerSqm || 0),
        ratePerPiece: roundInr(dto.ratePerPiece || 0),
        ratePerLitre: roundInr(dto.ratePerLitre || 0),
        gstRate: dto.gstRate ?? Number(mat.gstRate || 18),
        effectiveDate: dto.effectiveDate ? new Date(`${dto.effectiveDate.slice(0, 10)}T00:00:00.000Z`) : new Date(),
      },
      include: {
        material: { select: { id: true, sku: true, name: true, category: true, uom: true, gstRate: true } },
        supplier: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
      },
    });

    if (!dto.siteId && dto.localPurchaseRate > 0) {
      await this.prisma.material.update({
        where: { id: mat.id },
        data: { standardRate: roundInr(dto.localPurchaseRate), gstRate: dto.gstRate ?? mat.gstRate },
      });
    }

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'CalculatorMaterialRate',
      entityId: rec.id,
      action: 'UPSERTED',
      afterData: rec,
    });
    return rec;
  }

  // BOQ GENERATOR (Combine multiple calculations without duplication)
  async listBoqs(companyId: string, projectId?: string, siteId?: string) {
    return this.prisma.calculatorBoq.findMany({
      where: {
        companyId,
        ...(projectId ? { projectId } : {}),
        ...(siteId ? { siteId } : {}),
      },
      include: {
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
        items: { orderBy: { sortOrder: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getBoq(companyId: string, id: string) {
    const boq = await this.prisma.calculatorBoq.findFirst({
      where: { id, companyId },
      include: {
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
        items: {
          include: {
            material: { select: { id: true, sku: true, name: true, uom: true, gstRate: true } },
            sourceCalculation: { select: { id: true, calcNumber: true, title: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });
    if (!boq) throw new NotFoundException('BOQ not found');
    return boq;
  }

  private recomputeBoqTotals(
    items: Array<{ quantity: number; rate: number }>,
    equipmentCost: number,
    transportCost: number,
    otherCharges: number,
    discountAmount: number,
    gstRate: number,
  ) {
    const itemsSum = roundInr(items.reduce((s, it) => s + roundInr(it.quantity * it.rate), 0));
    const gross = roundInr(itemsSum + equipmentCost + transportCost + otherCharges);
    const subtotal = roundInr(Math.max(0, gross - discountAmount));
    const gstAmount = roundInr((subtotal * gstRate) / 100);
    const grandTotal = roundInr(subtotal + gstAmount);
    return { subtotal, gstAmount, grandTotal };
  }

  private buildBoqItemsFromCalcs(calcs: any[], startOrder = 0) {
    const out: any[] = [];
    let idx = startOrder;
    for (const c of calcs) {
      const sectionLabel = c.workActivity || c.calculatorType;
      const floorLabel = c.floorName || null;
      const mats = Array.isArray(c.materialLines) ? c.materialLines : [];
      for (const m of mats) {
        const qty = Number(m.finalQuantity || 0);
        const rate = Number(m.rate || 0);
        out.push({
          sourceCalculationId: c.id,
          sourceCalcVersion: c.versionNumber,
          sectionName: sectionLabel,
          floorName: floorLabel,
          ksrbCode: null,
          category: 'MATERIAL',
          materialId: m.materialId || null,
          itemName: m.itemName,
          description: `${c.calcNumber} • ${c.title}${m.description ? ` (${m.description})` : ''}`,
          unit: m.unit || 'NOS',
          baseQuantity: Number(m.baseQuantity || m.finalQuantity || 0),
          wastagePercent: Number(m.wastagePercent || 0),
          wastageQuantity: Number(m.wastageQuantity || 0),
          quantity: qty,
          materialRate: rate,
          labourRate: 0,
          rate,
          amount: roundInr(qty * rate),
          sortOrder: idx++,
        });
      }
      const labs = Array.isArray(c.labourLines) ? c.labourLines : [];
      for (const l of labs) {
        const days = Math.max(1, Number(l.workers || 1) * Number(l.days || 1));
        const amt = Number(l.totalCost || 0);
        const effRate = days > 0 ? roundInr(amt / days) : amt;
        out.push({
          sourceCalculationId: c.id,
          sourceCalcVersion: c.versionNumber,
          sectionName: sectionLabel,
          floorName: floorLabel,
          ksrbCode: null,
          category: 'LABOUR',
          materialId: null,
          itemName: `Labour — ${l.trade}`,
          description: `${c.calcNumber} • ${l.workers} worker(s) × ${l.days} day(s)`,
          unit: 'MAN-DAY',
          baseQuantity: days,
          wastagePercent: 0,
          wastageQuantity: 0,
          quantity: days,
          materialRate: 0,
          labourRate: effRate,
          rate: effRate,
          amount: roundInr(amt),
          sortOrder: idx++,
        });
      }
    }
    return out;
  }

  async createBoq(
    companyId: string,
    actorUserId: string,
    dto: {
      title: string;
      projectId?: string;
      siteId?: string;
      calculationIds?: string[];
      customItems?: Array<{
        category?: string;
        materialId?: string;
        itemName: string;
        description?: string;
        unit: string;
        quantity: number;
        rate: number;
      }>;
      equipmentCost?: number;
      transportCost?: number;
      otherCharges?: number;
      discountAmount?: number;
      gstRate?: number;
      notes?: string;
    },
  ) {
    const uniqueCalcIds = Array.from(new Set(dto.calculationIds || []));
    const calcs = uniqueCalcIds.length
      ? await this.prisma.calculatorCalculation.findMany({
          where: { id: { in: uniqueCalcIds }, companyId },
        })
      : [];

    const firstWithProj = calcs.find((c) => c.projectId || c.siteId);
    const links = await this.resolveSiteAndProject(
      companyId,
      dto.projectId || firstWithProj?.projectId,
      dto.siteId || firstWithProj?.siteId,
    );

    const calcItems = this.buildBoqItemsFromCalcs(calcs, 0);
    const extraItems = (dto.customItems || []).map((ci, i) => ({
      sourceCalculationId: null,
      sourceCalcVersion: null,
      category: ci.category || 'OTHER',
      materialId: ci.materialId || null,
      itemName: ci.itemName,
      description: ci.description || null,
      unit: ci.unit || 'NOS',
      baseQuantity: Number(ci.quantity || 0),
      wastagePercent: 0,
      wastageQuantity: 0,
      quantity: Number(ci.quantity || 0),
      rate: Number(ci.rate || 0),
      amount: roundInr(Number(ci.quantity || 0) * Number(ci.rate || 0)),
      sortOrder: calcItems.length + i,
    }));

    const allItems = [...calcItems, ...extraItems];
    const eq = Number(dto.equipmentCost || 0);
    const tr = Number(dto.transportCost || 0);
    const oth = Number(dto.otherCharges || 0);
    const disc = Number(dto.discountAmount || 0);
    const gst = Number(dto.gstRate ?? 18);
    const totals = this.recomputeBoqTotals(allItems, eq, tr, oth, disc, gst);

    const boqNumber = await this.nextSeqNumber(companyId, 'BOQ', () =>
      this.prisma.calculatorBoq.count({ where: { companyId } }),
    );

    const created = await this.prisma.calculatorBoq.create({
      data: {
        companyId,
        boqNumber,
        title: dto.title.trim(),
        projectId: links.projectId,
        siteId: links.siteId,
        equipmentCost: eq,
        transportCost: tr,
        otherCharges: oth,
        discountAmount: disc,
        gstRate: gst,
        subtotal: totals.subtotal,
        gstAmount: totals.gstAmount,
        grandTotal: totals.grandTotal,
        notes: dto.notes?.trim() || null,
        createdById: actorUserId,
        items: { create: allItems },
      },
      include: { items: true, project: true, site: true },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'CalculatorBoq',
      entityId: created.id,
      action: 'CREATED',
      afterData: { boqNumber: created.boqNumber, grandTotal: created.grandTotal },
    });

    return created;
  }

  async addCalculationsToBoq(
    companyId: string,
    actorUserId: string,
    boqId: string,
    calculationIds: string[],
  ) {
    const boq = await this.prisma.calculatorBoq.findFirst({
      where: { id: boqId, companyId },
      include: { items: true },
    });
    if (!boq) throw new NotFoundException('BOQ not found');

    const existingCalcIds = new Set(
      boq.items.map((i) => i.sourceCalculationId).filter(Boolean) as string[],
    );
    const requested = Array.from(new Set(calculationIds));
    const dupes = requested.filter((cid) => existingCalcIds.has(cid));
    if (dupes.length > 0 && dupes.length === requested.length) {
      throw new ConflictException(
        'Selected calculation(s) are already included in this BOQ; duplicate addition blocked.',
      );
    }

    const toAddIds = requested.filter((cid) => !existingCalcIds.has(cid));
    const calcs = await this.prisma.calculatorCalculation.findMany({
      where: { id: { in: toAddIds }, companyId },
    });
    if (calcs.length === 0) {
      throw new BadRequestException('No new calculations to add');
    }

    const newItems = this.buildBoqItemsFromCalcs(calcs, boq.items.length);
    const combined = [...boq.items.map((x) => ({ quantity: Number(x.quantity), rate: Number(x.rate) })), ...newItems];
    const totals = this.recomputeBoqTotals(
      combined,
      Number(boq.equipmentCost),
      Number(boq.transportCost),
      Number(boq.otherCharges),
      Number(boq.discountAmount),
      Number(boq.gstRate),
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.calculatorBoqItem.createMany({
        data: newItems.map((it) => ({ ...it, boqId: boq.id })),
      });
      await tx.calculatorBoq.update({
        where: { id: boq.id },
        data: {
          subtotal: totals.subtotal,
          gstAmount: totals.gstAmount,
          grandTotal: totals.grandTotal,
        },
      });
    });

    return this.getBoq(companyId, boq.id);
  }

  async approveBoq(companyId: string, actorUserId: string, boqId: string) {
    const boq = await this.prisma.calculatorBoq.findFirst({ where: { id: boqId, companyId } });
    if (!boq) throw new NotFoundException('BOQ not found');
    const updated = await this.prisma.calculatorBoq.update({
      where: { id: boq.id },
      data: { status: 'APPROVED', approvedById: actorUserId, approvedAt: new Date() },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'CalculatorBoq',
      entityId: boq.id,
      action: 'APPROVED',
      afterData: { boqNumber: boq.boqNumber },
    });
    return updated;
  }

  // INVENTORY INTEGRATION (Read-only stock comparison — NEVER deducts stock)
  async checkBoqInventoryShortage(companyId: string, boqId: string, siteIdOverride?: string) {
    const boq = await this.getBoq(companyId, boqId);
    const targetSiteId = siteIdOverride || boq.siteId || undefined;

    const warehouses = await this.prisma.warehouse.findMany({
      where: {
        companyId,
        isActive: true,
        ...(targetSiteId ? { OR: [{ siteId: targetSiteId }, { type: 'CENTRAL' }] } : {}),
      },
      select: { id: true, code: true, name: true, type: true, siteId: true },
    });
    const whIds = warehouses.map((w) => w.id);

    const balances = await this.prisma.inventoryBalance.findMany({
      where: { companyId, ...(whIds.length ? { warehouseId: { in: whIds } } : {}) },
      include: { material: { select: { id: true, sku: true, name: true, uom: true } } },
    });

    const companyMats = await this.prisma.material.findMany({
      where: { companyId, isActive: true },
    });

    // Aggregate required quantities per material/item across BOQ material items
    const reqMap = new Map<
      string,
      {
        materialId: string | null;
        itemName: string;
        unit: string;
        requiredQty: number;
        rate: number;
      }
    >();
    for (const it of boq.items) {
      if (it.category !== 'MATERIAL') continue;
      let matchedMatId = it.materialId;
      if (!matchedMatId) {
        const found = companyMats.find(
          (m) => m.name.trim().toLowerCase() === it.itemName.trim().toLowerCase(),
        );
        matchedMatId = found?.id || null;
      }
      const key = matchedMatId || `NAME::${it.itemName.toLowerCase()}::${it.unit}`;
      const cur = reqMap.get(key) || {
        materialId: matchedMatId,
        itemName: it.itemName,
        unit: it.unit,
        requiredQty: 0,
        rate: Number(it.rate || 0),
      };
      cur.requiredQty = roundQty(cur.requiredQty + Number(it.quantity), 3);
      if (Number(it.rate) > 0) cur.rate = Number(it.rate);
      reqMap.set(key, cur);
    }

    const lines = Array.from(reqMap.values()).map((r) => {
      const availableStock = r.materialId
        ? roundQty(
            balances
              .filter((b) => b.materialId === r.materialId)
              .reduce((s, b) => s + Math.max(0, Number(b.quantityOnHand || 0)), 0),
            3,
          )
        : 0;
      const shortageQty = roundQty(Math.max(0, r.requiredQty - availableStock), 3);
      return {
        ...r,
        availableStock,
        shortageQty,
        estimatedPurchaseCost: roundInr(shortageQty * r.rate),
      };
    });

    return {
      boqId: boq.id,
      boqNumber: boq.boqNumber,
      siteId: targetSiteId || null,
      lines,
      totalShortageValue: roundInr(lines.reduce((s, l) => s + l.estimatedPurchaseCost, 0)),
    };
  }

  // Create real Purchase Requisition from BOQ Shortage
  async createPurchaseRequisitionFromBoq(
    companyId: string,
    actorUserId: string,
    boqId: string,
    dto: { projectId?: string; siteId?: string; requiredDate?: string; onlyShortage?: boolean },
  ) {
    const boq = await this.getBoq(companyId, boqId);
    const check = await this.checkBoqInventoryShortage(companyId, boqId, dto.siteId);
    const siteId = dto.siteId || boq.siteId;
    if (!siteId) {
      throw new BadRequestException('Select a target Site before creating a Purchase Requisition');
    }
    const site = await this.prisma.site.findFirst({ where: { id: siteId, companyId } });
    if (!site) throw new NotFoundException('Site not found in company');

    const onlyShortage = dto.onlyShortage !== false;
    const candidateLines = check.lines.filter((l) =>
      onlyShortage ? l.shortageQty > 0 : l.requiredQty > 0,
    );
    if (candidateLines.length === 0) {
      throw new BadRequestException('No shortage or required material quantities found to requisition');
    }

    // Auto-resolve or create missing Material Master entries so every PR item has a valid materialId
    const resolvedItems: Array<{ materialId: string; quantity: number; estimatedRate: number; remarks: string }> = [];
    for (const l of candidateLines) {
      let matId = l.materialId;
      if (!matId) {
        const prefix = l.itemName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'CALC';
        const createdMat = await this.prisma.material.create({
          data: {
            companyId,
            sku: `${prefix}-${Math.floor(100 + Math.random() * 899)}`,
            name: l.itemName,
            category: 'BOQ / Calculator',
            uom: l.unit || 'NOS',
            standardRate: l.rate,
          },
        });
        matId = createdMat.id;
      }
      const qty = onlyShortage ? l.shortageQty : l.requiredQty;
      resolvedItems.push({
        materialId: matId,
        quantity: qty,
        estimatedRate: l.rate,
        remarks: `From BOQ ${boq.boqNumber} (Required: ${l.requiredQty}, Stock: ${l.availableStock})`,
      });
    }

    const prNumber = await this.nextSeqNumber(companyId, 'PR', () =>
      this.prisma.purchaseRequisition.count({ where: { companyId } }),
    );
    const reqDate = dto.requiredDate
      ? new Date(`${dto.requiredDate.slice(0, 10)}T00:00:00.000Z`)
      : new Date();

    const pr = await this.prisma.purchaseRequisition.create({
      data: {
        companyId,
        prNumber,
        projectId: dto.projectId || boq.projectId || site.projectId,
        siteId: site.id,
        requestedById: actorUserId,
        requiredDate: reqDate,
        status: 'SUBMITTED',
        notes: `Generated from Calculator BOQ ${boq.boqNumber} (${boq.title})`,
        items: { create: resolvedItems },
      },
      include: { items: { include: { material: true } }, project: true, site: true },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'PurchaseRequisition',
      entityId: pr.id,
      action: 'CREATED_FROM_BOQ',
      afterData: { prNumber: pr.prNumber, boqNumber: boq.boqNumber },
    });

    return pr;
  }

  // Create Customer Quotation from Calculator BOQ
  async createQuotationFromBoq(
    companyId: string,
    actorUserId: string,
    boqId: string,
    dto: { customerId: string; division?: string; subject?: string },
  ) {
    const boq = await this.getBoq(companyId, boqId);
    const customer = await this.prisma.customer.findFirst({
      where: { id: dto.customerId, companyId },
    });
    if (!customer) throw new NotFoundException('Customer not found in company');

    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    const qtnPrefix = company?.quotationPrefix || 'QTN';
    const qtnNumber = await this.nextSeqNumber(companyId, qtnPrefix, () =>
      this.prisma.quotation.count({ where: { companyId } }),
    );

    const today = new Date();
    const validUntil = new Date(today);
    validUntil.setDate(validUntil.getDate() + 30);

    const boqMaterialTotal = roundInr(
      boq.items
        .filter((it) => it.category === 'MATERIAL')
        .reduce((acc, it) => acc + Number(it.amount), 0),
    );
    const boqLabourTotal = roundInr(
      boq.items
        .filter((it) => it.category === 'LABOUR')
        .reduce((acc, it) => acc + Number(it.amount), 0),
    );

    const qtn = await this.prisma.quotation.create({
      data: {
        companyId,
        quotationNumber: qtnNumber,
        quotationDate: today,
        validUntil,
        division: (dto.division as any) || 'NEW_CONSTRUCTION',
        customerId: customer.id,
        projectName: boq.project?.name || boq.title,
        projectLocation: boq.site?.name || null,
        subject: dto.subject?.trim() || `Estimate & BOQ — ${boq.title}`,
        description: `Generated from Calculator BOQ ${boq.boqNumber}`,
        status: 'DRAFT',
        gstRate: Number(boq.gstRate || 18),
        overallDiscountAmount: Number(boq.discountAmount || 0),
        totalMaterialCost: boqMaterialTotal,
        totalLabourCost: boqLabourTotal,
        totalEquipmentCost: Number(boq.equipmentCost || 0),
        transportationCost: Number(boq.transportCost || 0),
        otherCharges: Number(boq.otherCharges || 0),
        subtotal: Number(boq.subtotal || 0),
        taxableAmount: Number(boq.subtotal || 0),
        totalTax: Number(boq.gstAmount || 0),
        grandTotal: Number(boq.grandTotal || 0),
        balanceAmount: Number(boq.grandTotal || 0),
        preparedById: actorUserId,
        items: {
          create: boq.items.map((it, idx) => ({
            companyId,
            srNo: idx + 1,
            workCategory: it.category,
            description: it.itemName,
            specifications: it.description || null,
            unit: it.unit,
            quantity: Number(it.quantity),
            materialRate: it.category === 'MATERIAL' ? Number(it.rate) : 0,
            labourRate: it.category === 'LABOUR' ? Number(it.rate) : 0,
            equipmentRate: it.category === 'EQUIPMENT' ? Number(it.rate) : 0,
            unitRate: Number(it.rate),
            lineTotal: Number(it.amount),
            taxRate: Number(boq.gstRate || 18),
            taxAmount: roundInr((Number(it.amount) * Number(boq.gstRate || 18)) / 100),
            finalAmount: roundInr(Number(it.amount) * (1 + Number(boq.gstRate || 18) / 100)),
          })),
        },
      },
      include: { items: true, customer: true },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Quotation',
      entityId: qtn.id,
      action: 'CREATED_FROM_BOQ',
      afterData: { quotationNumber: qtn.quotationNumber, boqNumber: boq.boqNumber },
    });

    return qtn;
  }

  // =========================================================================
  // CONSTRUCTION ESTIMATION BUILDER & EXCEL IMPORT (Shireen Manzil format)
  // =========================================================================

  private recomputeEstimateTotals<
    T extends {
      quantity: number;
      rate: number;
      amount?: number;
      gstPercent?: number;
      gstIncludedInRate?: boolean;
      isSectionHeader?: boolean;
      isSubtotalRow?: boolean;
      isPercentageItem?: boolean;
      percentageValue?: number;
    },
  >(items: T[], gstPercent = 0) {
    let baseSubtotal = 0;
    let percentageAdditions = 0;
    let itemExclusiveGstSum = 0;

    const computedItems = items.map((it): T & { amount: number; gstAmount: number; finalAmount: number } => {
      if (it.isSectionHeader || it.isSubtotalRow) {
        const sub = it.isSubtotalRow ? roundInr(baseSubtotal) : 0;
        return {
          ...it,
          amount: sub,
          gstAmount: 0,
          finalAmount: sub,
        };
      }
      if (it.isPercentageItem) {
        const pctVal = Number(it.percentageValue || 0);
        const amt = pctVal > 0 ? roundInr((baseSubtotal * pctVal) / 100) : roundInr(Number(it.amount || 0));
        percentageAdditions = roundInr(percentageAdditions + amt);
        return { ...it, amount: amt, gstAmount: 0, finalAmount: amt };
      }
      const qty = Number(it.quantity || 0);
      const rate = Number(it.rate || 0);
      const explicit = Number(it.amount || 0);
      const lineAmt = qty > 0 && rate > 0 ? roundInr(qty * rate) : explicit > 0 ? roundInr(explicit) : roundInr(rate > 0 ? rate : 0);
      baseSubtotal = roundInr(baseSubtotal + lineAmt);

      const itemGstPct = Number(it.gstPercent || 0);
      const gstIncl = Boolean(it.gstIncludedInRate);
      let lineGst = 0;
      let lineFinal = lineAmt;
      if (itemGstPct > 0) {
        if (gstIncl) {
          // Inclusive rate: extract GST breakdown without adding GST twice
          lineGst = roundInr(lineAmt - lineAmt / (1 + itemGstPct / 100));
          lineFinal = lineAmt;
        } else {
          lineGst = roundInr((lineAmt * itemGstPct) / 100);
          lineFinal = roundInr(lineAmt + lineGst);
          itemExclusiveGstSum = roundInr(itemExclusiveGstSum + lineGst);
        }
      }

      return { ...it, amount: lineAmt, gstAmount: lineGst, finalAmount: lineFinal };
    });

    const beforeTax = roundInr(baseSubtotal + percentageAdditions);
    // Do not apply GST twice if estimate GST% = 0 or items carry item-level exclusive GST
    const gstAmount =
      Number(gstPercent || 0) > 0
        ? roundInr((beforeTax * Number(gstPercent || 0)) / 100)
        : itemExclusiveGstSum;
    const grandTotal = roundInr(beforeTax + gstAmount);

    return {
      computedItems,
      subtotal: baseSubtotal,
      percentageAdditions,
      gstAmount,
      grandTotal,
    };
  }

  private buildEstimateItemsFromCalc(calc: any, startOrder: number, existingCount = 0) {
    const out: any[] = [];
    let idx = startOrder;
    const floorTag = calc.floorName || 'Ground Floor';
    const sectionTag = calc.workActivity || calc.calculatorType;

    // Header row for calculation
    const headerSl = String(existingCount + 1);
    const resultsSummary = (calc.resultsSummary || {}) as Record<string, any>;
    const metricBits: string[] = [];
    if (resultsSummary.netWallAreaSqFt != null) metricBits.push(`Net Area: ${resultsSummary.netWallAreaSqFt} SFT`);
    if (resultsSummary.totalVolumeCum != null) metricBits.push(`Vol: ${resultsSummary.totalVolumeCum} CMT`);

    out.push({
      slNo: headerSl,
      ksrbCode: null,
      sectionName: sectionTag,
      floorName: floorTag,
      nameOfWork: `${calc.title} (${calc.calcNumber})${metricBits.length ? ` — ${metricBits.join(', ')}` : ''}`,
      quantity: 0,
      unit: 'NOS',
      materialRate: 0,
      labourRate: 0,
      rate: 0,
      amount: 0,
      isSectionHeader: true,
      isSubtotalRow: false,
      isPercentageItem: false,
      percentageValue: 0,
      sourceCalculationId: calc.id,
      sortOrder: idx++,
    });

    const mats = Array.isArray(calc.materialLines) ? calc.materialLines : [];
    mats.forEach((m: any, mIdx: number) => {
      const qty = Number(m.finalQuantity || 0);
      const rate = Number(m.rate || 0);
      out.push({
        slNo: `${headerSl}.${mIdx + 1}`,
        ksrbCode: null,
        sectionName: sectionTag,
        floorName: floorTag,
        nameOfWork: `${m.itemName}${m.description ? ` — ${m.description}` : ''}`,
        quantity: qty,
        unit: m.unit || 'NOS',
        materialRate: rate,
        labourRate: 0,
        rate,
        amount: roundInr(qty * rate),
        isSectionHeader: false,
        isSubtotalRow: false,
        isPercentageItem: false,
        percentageValue: 0,
        sourceCalculationId: calc.id,
        sortOrder: idx++,
      });
    });

    const labs = Array.isArray(calc.labourLines) ? calc.labourLines : [];
    labs.forEach((l: any, lIdx: number) => {
      const days = Math.max(1, Number(l.workers || 1) * Number(l.days || 1));
      const amt = Number(l.totalCost || 0);
      const effRate = days > 0 ? roundInr(amt / days) : amt;
      out.push({
        slNo: `${headerSl}.${mats.length + lIdx + 1}`,
        ksrbCode: null,
        sectionName: sectionTag,
        floorName: floorTag,
        nameOfWork: `Labour — ${l.trade} (${l.workers} × ${l.days} days)`,
        quantity: days,
        unit: 'DAY',
        materialRate: 0,
        labourRate: effRate,
        rate: effRate,
        amount: roundInr(amt),
        isSectionHeader: false,
        isSubtotalRow: false,
        isPercentageItem: false,
        percentageValue: 0,
        sourceCalculationId: calc.id,
        sortOrder: idx++,
      });
    });

    return out;
  }

  async listEstimates(companyId: string, projectId?: string, siteId?: string) {
    return this.prisma.constructionEstimate.findMany({
      where: {
        companyId,
        ...(projectId ? { projectId } : {}),
        ...(siteId ? { siteId } : {}),
      },
      include: {
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
        customer: { select: { id: true, code: true, name: true, phone: true } },
        items: { orderBy: { sortOrder: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getEstimate(companyId: string, id: string) {
    const est = await this.prisma.constructionEstimate.findFirst({
      where: { id, companyId },
      include: {
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
        customer: { select: { id: true, code: true, name: true, phone: true, siteAddress: true } },
        items: {
          include: {
            sourceCalculation: { select: { id: true, calcNumber: true, title: true } },
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });
    if (!est) throw new NotFoundException('Construction Estimate not found');
    return est;
  }

  private normalizeEstimateItems(rawItems: any[]) {
    return rawItems.map((it, idx) => {
      const matRate = Number(it.materialRate || 0);
      const labRate = Number(it.labourRate || 0);
      const eqRate = Number(it.equipmentRate || 0);
      const componentSum = roundInr(matRate + labRate + eqRate);
      const rate = componentSum > 0 ? componentSum : roundInr(Number(it.rate || 0));
      const effectiveMatRate = componentSum > 0 ? roundInr(matRate) : rate;
      const qty = Number(it.quantity || 0);
      const amount = qty > 0 && rate > 0 ? roundInr(qty * rate) : roundInr(Number(it.amount || 0));
      const itemGstPct = Number(it.gstPercent || 0);
      const gstIncl = Boolean(it.gstIncludedInRate);
      const gstAmt =
        itemGstPct > 0
          ? gstIncl
            ? roundInr(amount - amount / (1 + itemGstPct / 100))
            : roundInr((amount * itemGstPct) / 100)
          : 0;
      const finalAmt = gstIncl ? amount : roundInr(amount + gstAmt);
      const nameStr = String(it.nameOfWork || 'Work Item').trim();

      return {
        slNo: it.slNo != null ? String(it.slNo) : String(idx + 1),
        ksrbCode: it.ksrbCode?.trim() || null,
        workCategory: it.workCategory?.trim() || inferWorkCategory(nameStr),
        sectionName: it.sectionName?.trim() || null,
        floorName: it.floorName?.trim() || null,
        nameOfWork: nameStr,
        fullDescription: it.fullDescription?.trim() || nameStr,
        specifications: it.specifications?.trim() || null,
        quantity: qty,
        unit: String(it.unit || 'NOS').trim(),
        measurementMethod: it.measurementMethod || 'DIRECT',
        dimLength: Number(it.dimLength || 0),
        dimWidth: Number(it.dimWidth || 0),
        dimHeight: Number(it.dimHeight || 0),
        dimDepth: Number(it.dimDepth || 0),
        dimCount: Number(it.dimCount ?? 1),
        measurementNotes: it.measurementNotes?.trim() || null,
        materialRate: effectiveMatRate,
        labourRate: roundInr(labRate),
        equipmentRate: roundInr(eqRate),
        rate,
        amount,
        gstPercent: itemGstPct,
        gstIncludedInRate: gstIncl,
        gstAmount: gstAmt,
        finalAmount: finalAmt,
        isSectionHeader: Boolean(it.isSectionHeader),
        isSubtotalRow: Boolean(it.isSubtotalRow),
        isPercentageItem: Boolean(it.isPercentageItem),
        percentageValue: Number(it.percentageValue || 0),
        sourceCalculationId: it.sourceCalculationId || null,
        sortOrder: idx,
      };
    });
  }

  async createEstimate(companyId: string, actorUserId: string, dto: any) {
    const links = await this.resolveSiteAndProject(companyId, dto.projectId, dto.siteId);
    const estimateNumber = await this.nextSeqNumber(companyId, 'EST', () =>
      this.prisma.constructionEstimate.count({ where: { companyId } }),
    );

    const normalized = this.normalizeEstimateItems(dto.items || []);
    const calcIds = Array.from(new Set(dto.calculationIds || [])) as string[];
    const calcs = calcIds.length
      ? await this.prisma.calculatorCalculation.findMany({ where: { id: { in: calcIds }, companyId } })
      : [];
    const fromCalcs = calcs.flatMap((c, ci) =>
      this.buildEstimateItemsFromCalc(c, normalized.length + ci * 20, normalized.length + ci),
    );
    const combined = [...normalized, ...fromCalcs].map((it, idx) => ({ ...it, sortOrder: idx }));
    const gstPercent = Number(dto.gstPercent ?? 0);
    const totals = this.recomputeEstimateTotals(combined, gstPercent);

    const created = await this.prisma.constructionEstimate.create({
      data: {
        companyId,
        estimateNumber,
        title: String(dto.title || 'Construction Cost Estimate').trim(),
        estimateType: dto.estimateType || 'NEW_CONSTRUCTION',
        customerId: dto.customerId || null,
        clientName: dto.clientName?.trim() || null,
        projectId: links.projectId,
        siteId: links.siteId,
        siteAddress: dto.siteAddress?.trim() || null,
        buildingType: dto.buildingType?.trim() || null,
        numberOfFloors: dto.numberOfFloors != null ? Number(dto.numberOfFloors) : 1,
        estimateDate: dto.estimateDate ? new Date(`${dto.estimateDate.slice(0, 10)}T00:00:00.000Z`) : new Date(),
        validUntil: dto.validUntil ? new Date(`${dto.validUntil.slice(0, 10)}T00:00:00.000Z`) : null,
        preparedById: actorUserId,
        description: dto.description?.trim() || null,
        gstPercent,
        subtotal: totals.subtotal,
        percentageAdditions: totals.percentageAdditions,
        gstAmount: totals.gstAmount,
        grandTotal: totals.grandTotal,
        termsAndConditions: dto.termsAndConditions?.trim() || null,
        items: { create: totals.computedItems },
      },
      include: { items: { orderBy: { sortOrder: 'asc' } }, project: true, site: true, customer: true },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ConstructionEstimate',
      entityId: created.id,
      action: 'CREATED',
      afterData: { estimateNumber: created.estimateNumber, grandTotal: created.grandTotal },
    });

    return created;
  }

  async updateEstimate(companyId: string, actorUserId: string, id: string, dto: any) {
    const existing = await this.getEstimate(companyId, id);
    if (existing.status === 'APPROVED') {
      throw new BadRequestException('Approved estimate cannot be silently overwritten. Duplicate or create a new revision instead.');
    }

    const links = await this.resolveSiteAndProject(
      companyId,
      dto.projectId !== undefined ? dto.projectId : existing.projectId,
      dto.siteId !== undefined ? dto.siteId : existing.siteId,
    );

    const normalized = dto.items
      ? this.normalizeEstimateItems(dto.items)
      : existing.items.map((it) => ({
          slNo: it.slNo || undefined,
          ksrbCode: it.ksrbCode || undefined,
          sectionName: it.sectionName || undefined,
          floorName: it.floorName || undefined,
          nameOfWork: it.nameOfWork,
          quantity: Number(it.quantity),
          unit: it.unit,
          materialRate: Number(it.materialRate),
          labourRate: Number(it.labourRate),
          rate: Number(it.rate),
          amount: Number(it.amount),
          isSectionHeader: it.isSectionHeader,
          isSubtotalRow: it.isSubtotalRow,
          isPercentageItem: it.isPercentageItem,
          percentageValue: Number(it.percentageValue),
          sourceCalculationId: it.sourceCalculationId || undefined,
          sortOrder: it.sortOrder,
        }));

    const gstPercent = Number(dto.gstPercent ?? existing.gstPercent);
    const totals = this.recomputeEstimateTotals<any>(normalized, gstPercent);

    await this.prisma.$transaction(async (tx) => {
      if (dto.items) {
        await tx.constructionEstimateItem.deleteMany({ where: { estimateId: existing.id } });
        await tx.constructionEstimateItem.createMany({
          data: totals.computedItems.map((it, idx) => ({ ...it, estimateId: existing.id, sortOrder: idx })),
        });
      }
      await tx.constructionEstimate.update({
        where: { id: existing.id },
        data: {
          title: dto.title?.trim() || existing.title,
          estimateType: dto.estimateType || existing.estimateType,
          customerId: dto.customerId !== undefined ? dto.customerId || null : existing.customerId,
          clientName: dto.clientName !== undefined ? dto.clientName?.trim() || null : existing.clientName,
          projectId: links.projectId,
          siteId: links.siteId,
          siteAddress: dto.siteAddress !== undefined ? dto.siteAddress?.trim() || null : existing.siteAddress,
          buildingType: dto.buildingType !== undefined ? dto.buildingType?.trim() || null : existing.buildingType,
          numberOfFloors: dto.numberOfFloors !== undefined ? Number(dto.numberOfFloors) : existing.numberOfFloors,
          description: dto.description !== undefined ? dto.description?.trim() || null : existing.description,
          termsAndConditions:
            dto.termsAndConditions !== undefined ? dto.termsAndConditions?.trim() || null : existing.termsAndConditions,
          gstPercent,
          subtotal: totals.subtotal,
          percentageAdditions: totals.percentageAdditions,
          gstAmount: totals.gstAmount,
          grandTotal: totals.grandTotal,
        },
      });
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ConstructionEstimate',
      entityId: existing.id,
      action: 'UPDATED',
      afterData: { grandTotal: totals.grandTotal },
    });

    return this.getEstimate(companyId, existing.id);
  }

  async addCalculationToEstimate(companyId: string, actorUserId: string, estimateId: string, calculationId: string) {
    const existing = await this.getEstimate(companyId, estimateId);
    if (existing.status === 'APPROVED') {
      throw new BadRequestException('Cannot modify an approved estimate');
    }

    const alreadyLinked = existing.items.some((i) => i.sourceCalculationId === calculationId);
    if (alreadyLinked) {
      throw new ConflictException(
        'This calculation is already added to the selected Estimate; duplicate addition prevented.',
      );
    }

    const calc = await this.prisma.calculatorCalculation.findFirst({
      where: { id: calculationId, companyId },
    });
    if (!calc) throw new NotFoundException('Saved calculation not found');

    const newRows = this.buildEstimateItemsFromCalc(
      calc,
      existing.items.length,
      existing.items.filter((i) => i.isSectionHeader).length,
    );

    const combinedForTotals = [
      ...existing.items.map((it) => ({
        quantity: Number(it.quantity),
        rate: Number(it.rate),
        amount: Number(it.amount),
        isSectionHeader: it.isSectionHeader,
        isSubtotalRow: it.isSubtotalRow,
        isPercentageItem: it.isPercentageItem,
        percentageValue: Number(it.percentageValue),
      })),
      ...newRows,
    ];
    const totals = this.recomputeEstimateTotals(combinedForTotals, Number(existing.gstPercent));

    await this.prisma.$transaction(async (tx) => {
      await tx.constructionEstimateItem.createMany({
        data: newRows.map((r) => ({ ...r, estimateId: existing.id })),
      });
      await tx.constructionEstimate.update({
        where: { id: existing.id },
        data: {
          subtotal: totals.subtotal,
          percentageAdditions: totals.percentageAdditions,
          gstAmount: totals.gstAmount,
          grandTotal: totals.grandTotal,
        },
      });
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ConstructionEstimate',
      entityId: existing.id,
      action: 'ADDED_CALCULATION',
      afterData: { calculationId, calcNumber: calc.calcNumber },
    });

    return this.getEstimate(companyId, existing.id);
  }

  async approveEstimate(companyId: string, actorUserId: string, id: string) {
    const existing = await this.getEstimate(companyId, id);
    const updated = await this.prisma.constructionEstimate.update({
      where: { id: existing.id },
      data: { status: 'APPROVED', approvedById: actorUserId, approvedAt: new Date() },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ConstructionEstimate',
      entityId: existing.id,
      action: 'APPROVED',
      afterData: { estimateNumber: existing.estimateNumber, grandTotal: existing.grandTotal },
    });
    return updated;
  }

  async deleteEstimate(companyId: string, actorUserId: string, id: string) {
    const existing = await this.getEstimate(companyId, id);
    if (existing.status === 'APPROVED') {
      throw new BadRequestException('Cannot delete an approved Construction Estimate');
    }
    await this.prisma.constructionEstimate.delete({ where: { id: existing.id } });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ConstructionEstimate',
      entityId: existing.id,
      action: 'DELETED_DRAFT',
      beforeData: { estimateNumber: existing.estimateNumber },
    });
    return { deleted: true };
  }

  // Reusable Item-Level Operations (Edit in place preserving ID & KSRB, Duplicate, Delete + Audit Trail)
  async updateEstimateItem(
    companyId: string,
    actorUserId: string,
    estimateId: string,
    itemId: string,
    dto: any,
  ) {
    const est = await this.getEstimate(companyId, estimateId);
    const existingItem = est.items.find((i) => i.id === itemId);
    if (!existingItem) throw new NotFoundException('Work item not found in this estimate');

    const matRate =
      dto.materialRate !== undefined ? Number(dto.materialRate) : Number(existingItem.materialRate || 0);
    const labRate =
      dto.labourRate !== undefined ? Number(dto.labourRate) : Number(existingItem.labourRate || 0);
    const eqRate =
      dto.equipmentRate !== undefined ? Number(dto.equipmentRate) : Number(existingItem.equipmentRate || 0);
    const componentTotal = roundInr(matRate + labRate + eqRate);
    const totalRate = componentTotal > 0 ? componentTotal : roundInr(Number(dto.rate ?? existingItem.rate ?? 0));
    const effectiveMatRate = componentTotal > 0 ? roundInr(matRate) : totalRate;

    const method = dto.measurementMethod ?? existingItem.measurementMethod ?? 'DIRECT';
    const dLen = Number(dto.dimLength ?? existingItem.dimLength ?? 0);
    const dWid = Number(dto.dimWidth ?? existingItem.dimWidth ?? 0);
    const dHt = Number(dto.dimHeight ?? existingItem.dimHeight ?? 0);
    const dDep = Number(dto.dimDepth ?? existingItem.dimDepth ?? 0);
    const dCnt = Math.max(0.01, Number(dto.dimCount ?? existingItem.dimCount ?? 1));

    let qty = Number(dto.quantity ?? existingItem.quantity ?? 0);
    if (method === 'DIMENSIONS' && dto.quantity === undefined) {
      const lenF = dLen > 0 ? dLen : 1;
      const widF = dWid > 0 ? dWid : 1;
      const htOrDep = dDep > 0 ? dDep : dHt > 0 ? dHt : 1;
      qty = roundQty(lenF * widF * htOrDep * dCnt, 3);
    }

    const nameOfWork = dto.nameOfWork !== undefined ? String(dto.nameOfWork).trim() : existingItem.nameOfWork;
    const itemGstPct = Number(dto.gstPercent ?? existingItem.gstPercent ?? 0);
    const gstIncl =
      dto.gstIncludedInRate !== undefined ? Boolean(dto.gstIncludedInRate) : Boolean(existingItem.gstIncludedInRate);
    const lineAmt =
      existingItem.isPercentageItem
        ? Number(existingItem.amount)
        : qty > 0 && totalRate > 0
          ? roundInr(qty * totalRate)
          : roundInr(Number(dto.amount ?? existingItem.amount ?? 0));
    const lineGst =
      itemGstPct > 0
        ? gstIncl
          ? roundInr(lineAmt - lineAmt / (1 + itemGstPct / 100))
          : roundInr((lineAmt * itemGstPct) / 100)
        : 0;
    const lineFinal = gstIncl ? lineAmt : roundInr(lineAmt + lineGst);

    const updatedItemsForEst = est.items.map((it) => {
      if (it.id !== itemId) {
        return {
          quantity: Number(it.quantity),
          rate: Number(it.rate),
          amount: Number(it.amount),
          gstPercent: Number(it.gstPercent || 0),
          gstIncludedInRate: Boolean(it.gstIncludedInRate),
          isSectionHeader: it.isSectionHeader,
          isSubtotalRow: it.isSubtotalRow,
          isPercentageItem: it.isPercentageItem,
          percentageValue: Number(it.percentageValue),
        };
      }
      return {
        quantity: qty,
        rate: totalRate,
        amount: lineAmt,
        gstPercent: itemGstPct,
        gstIncludedInRate: gstIncl,
        isSectionHeader: dto.isSectionHeader ?? it.isSectionHeader,
        isSubtotalRow: it.isSubtotalRow,
        isPercentageItem: dto.isPercentageItem ?? it.isPercentageItem,
        percentageValue: Number(dto.percentageValue ?? it.percentageValue),
      };
    });

    const totals = this.recomputeEstimateTotals(updatedItemsForEst, Number(est.gstPercent || 0));

    await this.prisma.$transaction(async (tx) => {
      await tx.constructionEstimateItem.update({
        where: { id: itemId },
        data: {
          slNo: dto.slNo !== undefined ? String(dto.slNo) : existingItem.slNo,
          ksrbCode: dto.ksrbCode !== undefined ? dto.ksrbCode?.trim() || null : existingItem.ksrbCode,
          workCategory:
            dto.workCategory !== undefined
              ? dto.workCategory?.trim() || null
              : existingItem.workCategory || inferWorkCategory(nameOfWork),
          sectionName: dto.sectionName !== undefined ? dto.sectionName?.trim() || null : existingItem.sectionName,
          floorName: dto.floorName !== undefined ? dto.floorName?.trim() || null : existingItem.floorName,
          nameOfWork,
          fullDescription:
            dto.fullDescription !== undefined ? dto.fullDescription?.trim() || null : existingItem.fullDescription,
          specifications:
            dto.specifications !== undefined ? dto.specifications?.trim() || null : existingItem.specifications,
          quantity: qty,
          unit: dto.unit !== undefined ? String(dto.unit).trim() : existingItem.unit,
          measurementMethod: method,
          dimLength: dLen,
          dimWidth: dWid,
          dimHeight: dHt,
          dimDepth: dDep,
          dimCount: dCnt,
          measurementNotes:
            dto.measurementNotes !== undefined ? dto.measurementNotes?.trim() || null : existingItem.measurementNotes,
          materialRate: effectiveMatRate,
          labourRate: roundInr(labRate),
          equipmentRate: roundInr(eqRate),
          rate: totalRate,
          amount: lineAmt,
          gstPercent: itemGstPct,
          gstIncludedInRate: gstIncl,
          gstAmount: lineGst,
          finalAmount: lineFinal,
        },
      });
      await tx.constructionEstimate.update({
        where: { id: est.id },
        data: {
          subtotal: totals.subtotal,
          percentageAdditions: totals.percentageAdditions,
          gstAmount: totals.gstAmount,
          grandTotal: totals.grandTotal,
        },
      });
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ConstructionEstimateItem',
      entityId: itemId,
      action: est.status === 'APPROVED' ? 'APPROVED_ITEM_MODIFIED' : 'ITEM_UPDATED',
      beforeData: {
        estimateStatus: est.status,
        slNo: existingItem.slNo,
        ksrbCode: existingItem.ksrbCode,
        quantity: Number(existingItem.quantity),
        rate: Number(existingItem.rate),
        amount: Number(existingItem.amount),
      },
      afterData: {
        estimateId: est.id,
        slNo: dto.slNo ?? existingItem.slNo,
        ksrbCode: dto.ksrbCode ?? existingItem.ksrbCode,
        quantity: qty,
        rate: totalRate,
        amount: lineAmt,
        estimateGrandTotal: totals.grandTotal,
      },
    });

    return this.getEstimate(companyId, est.id);
  }

  async duplicateEstimateItem(
    companyId: string,
    actorUserId: string,
    estimateId: string,
    itemId: string,
  ) {
    const est = await this.getEstimate(companyId, estimateId);
    const src = est.items.find((i) => i.id === itemId);
    if (!src) throw new NotFoundException('Work item not found in this estimate');

    const rebuilt = est.items.flatMap((it) => {
      const baseRow = {
        slNo: it.slNo,
        ksrbCode: it.ksrbCode,
        workCategory: it.workCategory,
        sectionName: it.sectionName,
        floorName: it.floorName,
        nameOfWork: it.nameOfWork,
        fullDescription: it.fullDescription,
        specifications: it.specifications,
        quantity: Number(it.quantity),
        unit: it.unit,
        measurementMethod: it.measurementMethod,
        dimLength: Number(it.dimLength),
        dimWidth: Number(it.dimWidth),
        dimHeight: Number(it.dimHeight),
        dimDepth: Number(it.dimDepth),
        dimCount: Number(it.dimCount),
        measurementNotes: it.measurementNotes,
        materialRate: Number(it.materialRate),
        labourRate: Number(it.labourRate),
        equipmentRate: Number(it.equipmentRate),
        rate: Number(it.rate),
        amount: Number(it.amount),
        gstPercent: Number(it.gstPercent),
        gstIncludedInRate: Boolean(it.gstIncludedInRate),
        gstAmount: Number(it.gstAmount),
        finalAmount: Number(it.finalAmount),
        isSectionHeader: it.isSectionHeader,
        isSubtotalRow: it.isSubtotalRow,
        isPercentageItem: it.isPercentageItem,
        percentageValue: Number(it.percentageValue),
        sourceCalculationId: it.sourceCalculationId,
      };
      if (it.id !== itemId) return [baseRow];
      return [
        baseRow,
        {
          ...baseRow,
          slNo: `${it.slNo || '1'}.dup`,
          nameOfWork: `${it.nameOfWork} (Copy)`,
        },
      ];
    });

    const totals = this.recomputeEstimateTotals(rebuilt, Number(est.gstPercent || 0));

    await this.prisma.$transaction(async (tx) => {
      await tx.constructionEstimateItem.deleteMany({ where: { estimateId: est.id } });
      await tx.constructionEstimateItem.createMany({
        data: totals.computedItems.map((row, idx) => ({ ...row, estimateId: est.id, sortOrder: idx })),
      });
      await tx.constructionEstimate.update({
        where: { id: est.id },
        data: {
          subtotal: totals.subtotal,
          percentageAdditions: totals.percentageAdditions,
          gstAmount: totals.gstAmount,
          grandTotal: totals.grandTotal,
        },
      });
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ConstructionEstimateItem',
      entityId: itemId,
      action: est.status === 'APPROVED' ? 'APPROVED_ITEM_DUPLICATED' : 'ITEM_DUPLICATED',
      afterData: { estimateId: est.id, sourceSlNo: src.slNo, grandTotal: totals.grandTotal },
    });

    return this.getEstimate(companyId, est.id);
  }

  async deleteEstimateItem(
    companyId: string,
    actorUserId: string,
    estimateId: string,
    itemId: string,
  ) {
    const est = await this.getEstimate(companyId, estimateId);
    const target = est.items.find((i) => i.id === itemId);
    if (!target) throw new NotFoundException('Work item not found in this estimate');

    const remaining = est.items
      .filter((i) => i.id !== itemId)
      .map((it) => ({
        quantity: Number(it.quantity),
        rate: Number(it.rate),
        amount: Number(it.amount),
        gstPercent: Number(it.gstPercent || 0),
        gstIncludedInRate: Boolean(it.gstIncludedInRate),
        isSectionHeader: it.isSectionHeader,
        isSubtotalRow: it.isSubtotalRow,
        isPercentageItem: it.isPercentageItem,
        percentageValue: Number(it.percentageValue),
      }));
    const totals = this.recomputeEstimateTotals(remaining, Number(est.gstPercent || 0));

    await this.prisma.$transaction(async (tx) => {
      await tx.constructionEstimateItem.delete({ where: { id: itemId } });
      await tx.constructionEstimate.update({
        where: { id: est.id },
        data: {
          subtotal: totals.subtotal,
          percentageAdditions: totals.percentageAdditions,
          gstAmount: totals.gstAmount,
          grandTotal: totals.grandTotal,
        },
      });
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ConstructionEstimateItem',
      entityId: itemId,
      action: est.status === 'APPROVED' ? 'APPROVED_ITEM_DELETED' : 'ITEM_DELETED',
      beforeData: {
        estimateStatus: est.status,
        slNo: target.slNo,
        nameOfWork: target.nameOfWork,
        amount: Number(target.amount),
      },
      afterData: { grandTotal: totals.grandTotal },
    });

    return this.getEstimate(companyId, est.id);
  }

  async checkEstimateInventoryShortage(companyId: string, estimateId: string, siteIdOverride?: string) {
    const est = await this.getEstimate(companyId, estimateId);
    const targetSiteId = siteIdOverride || est.siteId || undefined;
    const warehouses = await this.prisma.warehouse.findMany({
      where: {
        companyId,
        isActive: true,
        ...(targetSiteId ? { OR: [{ siteId: targetSiteId }, { type: 'CENTRAL' }] } : {}),
      },
      select: { id: true, code: true, name: true, type: true, siteId: true },
    });
    const whIds = warehouses.map((w) => w.id);
    const balances = await this.prisma.inventoryBalance.findMany({
      where: { companyId, ...(whIds.length ? { warehouseId: { in: whIds } } : {}) },
      include: { material: { select: { id: true, sku: true, name: true, uom: true } } },
    });
    const companyMats = await this.prisma.material.findMany({ where: { companyId, isActive: true } });

    const reqMap = new Map<
      string,
      { materialId: string | null; itemName: string; unit: string; requiredQty: number; rate: number }
    >();

    for (const it of est.items) {
      if (it.isSectionHeader || it.isSubtotalRow || it.isPercentageItem) continue;
      if (Number(it.quantity) <= 0) continue;
      // Skip pure labour rows
      if (it.unit === 'DAY' && it.nameOfWork.toLowerCase().includes('labour')) continue;

      const cleanName = it.nameOfWork.split('—')[0].trim();
      const matched = companyMats.find(
        (m) =>
          m.name.trim().toLowerCase() === cleanName.toLowerCase() ||
          cleanName.toLowerCase().includes(m.name.trim().toLowerCase()),
      );
      const key = matched?.id || `EST::${cleanName.toLowerCase()}::${it.unit}`;
      const cur = reqMap.get(key) || {
        materialId: matched?.id || null,
        itemName: matched?.name || cleanName,
        unit: it.unit || matched?.uom || 'NOS',
        requiredQty: 0,
        rate: Number(it.rate || it.materialRate || matched?.standardRate || 0),
      };
      cur.requiredQty = roundQty(cur.requiredQty + Number(it.quantity), 3);
      if (Number(it.rate) > 0) cur.rate = Number(it.rate);
      reqMap.set(key, cur);
    }

    const lines = Array.from(reqMap.values()).map((r) => {
      const availableStock = r.materialId
        ? roundQty(
            balances
              .filter((b) => b.materialId === r.materialId)
              .reduce((s, b) => s + Math.max(0, Number(b.quantityOnHand || 0)), 0),
            3,
          )
        : 0;
      const shortageQty = roundQty(Math.max(0, r.requiredQty - availableStock), 3);
      return {
        ...r,
        availableStock,
        shortageQty,
        estimatedPurchaseCost: roundInr(shortageQty * r.rate),
      };
    });

    return {
      estimateId: est.id,
      estimateNumber: est.estimateNumber,
      siteId: targetSiteId || null,
      lines,
      totalShortageValue: roundInr(lines.reduce((s, l) => s + l.estimatedPurchaseCost, 0)),
    };
  }

  async createPrFromEstimate(
    companyId: string,
    actorUserId: string,
    estimateId: string,
    dto: { projectId?: string; siteId?: string; requiredDate?: string; onlyShortage?: boolean },
  ) {
    const est = await this.getEstimate(companyId, estimateId);
    const check = await this.checkEstimateInventoryShortage(companyId, estimateId, dto.siteId);
    const siteId = dto.siteId || est.siteId;
    if (!siteId) {
      throw new BadRequestException('Select a target Site before creating a Purchase Requisition from this Estimate');
    }
    const site = await this.prisma.site.findFirst({ where: { id: siteId, companyId } });
    if (!site) throw new NotFoundException('Site not found in company');

    const onlyShortage = dto.onlyShortage !== false;
    const candidateLines = check.lines.filter((l) => (onlyShortage ? l.shortageQty > 0 : l.requiredQty > 0));
    if (candidateLines.length === 0) {
      throw new BadRequestException('No shortage or required material quantities found to requisition');
    }

    const resolvedItems: Array<{ materialId: string; quantity: number; estimatedRate: number; remarks: string }> = [];
    for (const l of candidateLines) {
      let matId = l.materialId;
      if (!matId) {
        const prefix = l.itemName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'ESTM';
        const createdMat = await this.prisma.material.create({
          data: {
            companyId,
            sku: `${prefix}-${Math.floor(100 + Math.random() * 899)}`,
            name: l.itemName,
            category: 'Estimation / BOQ',
            uom: l.unit || 'NOS',
            standardRate: l.rate,
          },
        });
        matId = createdMat.id;
      }
      const qty = onlyShortage ? l.shortageQty : l.requiredQty;
      resolvedItems.push({
        materialId: matId,
        quantity: qty,
        estimatedRate: l.rate,
        remarks: `From Estimate ${est.estimateNumber} (Required: ${l.requiredQty}, Stock: ${l.availableStock})`,
      });
    }

    const prNumber = await this.nextSeqNumber(companyId, 'PR', () =>
      this.prisma.purchaseRequisition.count({ where: { companyId } }),
    );
    const reqDate = dto.requiredDate ? new Date(`${dto.requiredDate.slice(0, 10)}T00:00:00.000Z`) : new Date();

    const pr = await this.prisma.purchaseRequisition.create({
      data: {
        companyId,
        prNumber,
        projectId: dto.projectId || est.projectId || site.projectId,
        siteId: site.id,
        requestedById: actorUserId,
        requiredDate: reqDate,
        status: 'SUBMITTED',
        notes: `Generated from Construction Estimate ${est.estimateNumber} (${est.title})`,
        items: { create: resolvedItems },
      },
      include: { items: { include: { material: true } }, project: true, site: true },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'PurchaseRequisition',
      entityId: pr.id,
      action: 'CREATED_FROM_ESTIMATE',
      afterData: { prNumber: pr.prNumber, estimateNumber: est.estimateNumber },
    });

    return pr;
  }

  // EXCEL ESTIMATION IMPORT (Preserves Shireen Manzil layout, KSRB codes, G.F/F.F floors, 7% items & flags warnings without silently altering numbers)
  previewExcelEstimate(dto: {
    filename: string;
    fileBase64: string;
    sheetName?: string;
    columnMapping?: {
      slNoCol?: number;
      nameCol?: number;
      qtyCol?: number;
      unitCol?: number;
      rateCol?: number;
      amountCol?: number;
    };
  }) {
    const cleanB64 = String(dto.fileBase64 || '').replace(/^data:[^;]+;base64,/, '');
    if (!cleanB64) throw new BadRequestException('No Excel file data provided');
    const buf = Buffer.from(cleanB64, 'base64');
    const workbook = XLSX.read(buf, { type: 'buffer', cellFormula: true, cellNF: true });
    const targetSheet =
      (dto.sheetName && workbook.SheetNames.includes(dto.sheetName) ? dto.sheetName : workbook.SheetNames[0]) ||
      'Sheet1';
    const sheet = workbook.Sheets[targetSheet];
    if (!sheet) throw new BadRequestException('Excel workbook contains no readable sheets');

    const rows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, raw: true, defval: null });
    // Detect header row (SL.NO / NAME OF WORK / QTY / UNIT / RATE / AMOUNT)
    let headerRowIdx = -1;
    let detectedMapping = { slNoCol: 0, nameCol: 1, qtyCol: 2, unitCol: 3, rateCol: 4, amountCol: 5 };
    let detectedTitle = dto.filename.replace(/\.(xlsx|xls|csv)$/i, '');

    for (let r = 0; r < Math.min(rows.length, 25); r++) {
      const row = rows[r] || [];
      const rowStrings = row.map((c) => String(c ?? '').trim().toUpperCase());
      if (r <= 4 && rowStrings.some((s) => s.includes('ESTIMATE') || s.includes('ESTIMATION') || s.includes('PROPOSED'))) {
        const nonEmpty = row.find((c) => c && String(c).trim().length > 4);
        if (nonEmpty) detectedTitle = String(nonEmpty).trim();
      }
      const hasName = rowStrings.findIndex((s) => s.includes('NAME') || s.includes('DESCRIPTION') || s.includes('WORK'));
      const hasSl = rowStrings.findIndex((s) => s.includes('SL') || s === 'NO');
      const hasQty = rowStrings.findIndex((s) => s.includes('QTY') || s.includes('QUANT'));
      const hasRate = rowStrings.findIndex((s) => s.includes('RATE'));
      if (hasName >= 0 && (hasQty >= 0 || hasRate >= 0 || hasSl >= 0)) {
        headerRowIdx = r;
        const hasUnit = rowStrings.findIndex((s) => s.includes('UNIT'));
        const hasAmt = rowStrings.findIndex((s) => s.includes('AMOUNT') || s.includes('TOTAL'));
        detectedMapping = {
          slNoCol: hasSl >= 0 ? hasSl : 0,
          nameCol: hasName,
          qtyCol: hasQty >= 0 ? hasQty : hasName + 1,
          unitCol: hasUnit >= 0 ? hasUnit : hasName + 2,
          rateCol: hasRate >= 0 ? hasRate : hasName + 3,
          amountCol: hasAmt >= 0 ? hasAmt : hasName + 4,
        };
        break;
      }
    }

    const mapping = {
      slNoCol: dto.columnMapping?.slNoCol ?? detectedMapping.slNoCol,
      nameCol: dto.columnMapping?.nameCol ?? detectedMapping.nameCol,
      qtyCol: dto.columnMapping?.qtyCol ?? detectedMapping.qtyCol,
      unitCol: dto.columnMapping?.unitCol ?? detectedMapping.unitCol,
      rateCol: dto.columnMapping?.rateCol ?? detectedMapping.rateCol,
      amountCol: dto.columnMapping?.amountCol ?? detectedMapping.amountCol,
    };

    const startRow = headerRowIdx >= 0 ? headerRowIdx + 1 : 0;
    const warnings: Array<{ rowNumber: number; severity: 'WARN' | 'ERROR'; message: string }> = [];
    const parsedItems: any[] = [];
    const seenMainSl = new Map<string, number>();
    const seenDescriptions = new Map<string, number>();
    let currentSection = '';
    let detectedSubtotal = 0;
    let detectedGrandTotal = 0;
    let clientHint: string | null = null;

    const cleanNum = (v: any): number | null => {
      if (v === null || v === undefined || String(v).trim() === '') return null;
      const n = Number(String(v).replace(/[,₹\s]/g, ''));
      return Number.isFinite(n) ? n : NaN;
    };

    for (let r = startRow; r < rows.length; r++) {
      const row = rows[r] || [];
      const rowNumber = r + 1;
      const rawSl = row[mapping.slNoCol];
      const rawName = row[mapping.nameCol];
      const rawQty = row[mapping.qtyCol];
      const rawUnit = row[mapping.unitCol];
      const rawRate = row[mapping.rateCol];
      const rawAmt = row[mapping.amountCol];

      const slStr = rawSl != null ? String(rawSl).trim() : '';
      const nameStr = rawName != null ? String(rawName).trim() : '';
      const unitStr = rawUnit != null ? String(rawUnit).trim() : '';

      // Skip blank rows
      if (!slStr && !nameStr && rawQty == null && rawRate == null && rawAmt == null) continue;

      const qtyNum = cleanNum(rawQty);
      const rateNum = cleanNum(rawRate);
      const amtNum = cleanNum(rawAmt);

      if (nameStr.toUpperCase().includes('CLIENT') || nameStr.toUpperCase().includes('PROPOSED') || nameStr.toUpperCase().includes('OWNER')) {
        clientHint = clientHint || nameStr;
      }

      // Check Excel cell formula errors
      for (const colIdx of [mapping.qtyCol, mapping.rateCol, mapping.amountCol]) {
        const addr = XLSX.utils.encode_cell({ r, c: colIdx });
        const cell = sheet[addr];
        if (cell && (cell.t === 'e' || (typeof cell.v === 'string' && /^#(REF|DIV\/0|VALUE|NAME|N\/A|NUM)!/i.test(cell.v)))) {
          warnings.push({
            rowNumber,
            severity: 'ERROR',
            message: `Formula error (${cell.v || 'ERR'}) detected in cell ${addr}`,
          });
        }
      }

      if (Number.isNaN(qtyNum) || Number.isNaN(rateNum) || Number.isNaN(amtNum)) {
        warnings.push({
          rowNumber,
          severity: 'ERROR',
          message: `Non-numeric value in Qty/Rate/Amount on row ${rowNumber} ("${nameStr.slice(0, 40)}")`,
        });
      }

      // Grand Total / Subtotal rows
      const upperName = nameStr.toUpperCase();
      if (!slStr && !qtyNum && !rateNum && amtNum && amtNum > 0) {
        if (upperName.includes('SUBTOTAL') || upperName.includes('SUB TOTAL') || !nameStr) {
          detectedSubtotal = roundInr(amtNum);
          parsedItems.push({
            slNo: slStr || '-',
            ksrbCode: null,
            sectionName: currentSection || null,
            floorName: null,
            nameOfWork: nameStr || 'Subtotal Carried Over',
            quantity: 0,
            unit: 'L.S',
            rate: 0,
            amount: roundInr(amtNum),
            isSectionHeader: false,
            isSubtotalRow: true,
            isPercentageItem: false,
            percentageValue: 0,
          });
          continue;
        }
        if (upperName.includes('TOTAL') || upperName.includes('LAKH') || upperName.includes('CRORE') || upperName.includes('ONLY')) {
          detectedGrandTotal = roundInr(amtNum);
          continue;
        }
      }
      if (upperName.includes('TOTAL AMOUNT') && amtNum) {
        detectedGrandTotal = roundInr(amtNum);
        continue;
      }

      // Extract KSRB code if present in name or next col
      const ksrbMatch = nameStr.match(/K\.?S\.?R\.?B\.?\s*[-:]?\s*([A-Z0-9.\-/ ]{3,25})/i);
      const ksrbCode = ksrbMatch ? ksrbMatch[0].trim() : null;

      // Extract Floor annotation
      let floorName: string | null = null;
      if (/\(G\.?F\.?\)|GROUND\s*FLOOR/i.test(nameStr)) floorName = 'Ground Floor';
      else if (/\(F\.?F\.?\)|FIRST\s*FLOOR/i.test(nameStr)) floorName = 'First Floor';
      else if (/\(S\.?F\.?\)|SECOND\s*FLOOR/i.test(nameStr)) floorName = 'Second Floor';
      else if (/TERRACE|ROOF/i.test(nameStr)) floorName = 'Terrace';

      // Percentage item detection (e.g., 7% | L.S | =F79*7%)
      const pctMatch =
        slStr.match(/^(\d+(?:\.\d+)?)\s*%$/) || nameStr.match(/(\d+(?:\.\d+)?)\s*%.*(?:WATER|ELECTR|CONTING|MISC|ADD)/i);
      const isPercentageItem = Boolean(pctMatch) || (unitStr.toUpperCase() === 'L.S' && /%/.test(slStr + ' ' + nameStr));
      const pctValue = pctMatch ? Number(pctMatch[1]) : 0;

      // Section Header detection (has Sl.No + Name, but zero/null Qty, Rate, Amount)
      const isSectionHeader =
        Boolean(nameStr) &&
        qtyNum === null &&
        rateNum === null &&
        (amtNum === null || amtNum === 0) &&
        !isPercentageItem;

      if (isSectionHeader) {
        currentSection = nameStr.slice(0, 80);
      }

      // Numeric validations & warnings
      if (!isSectionHeader && !isPercentageItem && nameStr) {
        if (qtyNum === null && unitStr.toUpperCase() !== 'L.S') {
          warnings.push({
            rowNumber,
            severity: 'WARN',
            message: `Row ${rowNumber} ("${nameStr.slice(0, 42)}"): Missing quantity for unit "${unitStr || '-'}"`,
          });
        }
        if (rateNum === null && unitStr.toUpperCase() !== 'L.S') {
          warnings.push({
            rowNumber,
            severity: 'WARN',
            message: `Row ${rowNumber} ("${nameStr.slice(0, 42)}"): Missing unit rate`,
          });
        }
        if (qtyNum != null && !Number.isNaN(qtyNum) && rateNum != null && !Number.isNaN(rateNum) && amtNum != null && !Number.isNaN(amtNum)) {
          const expected = roundInr(qtyNum * rateNum);
          if (Math.abs(expected - roundInr(amtNum)) > Math.max(2, expected * 0.01)) {
            warnings.push({
              rowNumber,
              severity: 'WARN',
              message: `Row ${rowNumber}: Qty (${qtyNum}) × Rate (${rateNum}) = ${expected}, but Excel Amount is ${roundInr(amtNum)} (imported value preserved)`,
            });
          }
        }
      }

      // Duplicate Sl.No check (non-sub-item numeric Sl.No like duplicate "9")
      if (slStr && /^\d+$/.test(slStr)) {
        if (seenMainSl.has(slStr)) {
          warnings.push({
            rowNumber,
            severity: 'WARN',
            message: `Duplicate item number "${slStr}" on row ${rowNumber} (first appeared on row ${seenMainSl.get(slStr)})`,
          });
        } else {
          seenMainSl.set(slStr, rowNumber);
        }
      }

      // Duplicate description check
      if (!isSectionHeader && nameStr.length > 10) {
        const descKey = nameStr.toLowerCase().replace(/\s+/g, ' ');
        if (seenDescriptions.has(descKey)) {
          warnings.push({
            rowNumber,
            severity: 'WARN',
            message: `Duplicate work description on row ${rowNumber} (matches row ${seenDescriptions.get(descKey)})`,
          });
        } else {
          seenDescriptions.set(descKey, rowNumber);
        }
      }

      if (!nameStr && !isPercentageItem) continue;

      const safeQty = qtyNum != null && !Number.isNaN(qtyNum) ? qtyNum : 0;
      const safeRate = rateNum != null && !Number.isNaN(rateNum) ? roundInr(rateNum) : 0;
      // NEVER silently change imported amount if provided; otherwise compute qty * rate
      const preservedAmt =
        amtNum != null && !Number.isNaN(amtNum)
          ? roundInr(amtNum)
          : !isSectionHeader
            ? roundInr(safeQty * safeRate)
            : 0;

      parsedItems.push({
        slNo: slStr || (isPercentageItem ? `${pctValue}%` : String(parsedItems.length + 1)),
        ksrbCode,
        workCategory: inferWorkCategory(nameStr),
        sectionName: currentSection || null,
        floorName,
        nameOfWork: nameStr || (isPercentageItem ? `${pctValue}% Percentage Addition` : 'Work Item'),
        fullDescription: nameStr || (isPercentageItem ? `${pctValue}% Percentage Addition` : 'Work Item'),
        quantity: safeQty,
        unit: unitStr || (isPercentageItem ? 'L.S' : 'NOS'),
        materialRate: safeRate,
        labourRate: 0,
        rate: safeRate,
        amount: preservedAmt,
        isSectionHeader,
        isSubtotalRow: false,
        isPercentageItem,
        percentageValue: pctValue,
      });
    }

    const workSum = roundInr(
      parsedItems
        .filter((i) => !i.isSectionHeader && !i.isSubtotalRow && !i.isPercentageItem)
        .reduce((s, i) => s + Number(i.amount || 0), 0),
    );
    const pctSum = roundInr(
      parsedItems
        .filter((i) => i.isPercentageItem)
        .reduce((s, i) => s + Number(i.amount || 0), 0),
    );

    return {
      filename: dto.filename,
      sheetNames: workbook.SheetNames,
      activeSheet: targetSheet,
      headerRowNumber: headerRowIdx >= 0 ? headerRowIdx + 1 : null,
      detectedMapping: mapping,
      detectedTitle,
      clientHint,
      items: parsedItems,
      warnings,
      summary: {
        totalRows: parsedItems.length,
        sectionHeaders: parsedItems.filter((i) => i.isSectionHeader).length,
        workItems: parsedItems.filter((i) => !i.isSectionHeader && !i.isSubtotalRow && !i.isPercentageItem).length,
        percentageItems: parsedItems.filter((i) => i.isPercentageItem).length,
        computedWorkSubtotal: workSum,
        computedPercentageTotal: pctSum,
        detectedExcelSubtotal: detectedSubtotal || workSum,
        detectedExcelGrandTotal: detectedGrandTotal || roundInr(workSum + pctSum),
      },
    };
  }

  async importExcelEstimate(companyId: string, actorUserId: string, dto: any) {
    const preview = dto.items?.length
      ? {
          filename: dto.filename || 'import.xlsx',
          detectedTitle: dto.title,
          items: dto.items,
          warnings: dto.warnings || [],
        }
      : this.previewExcelEstimate({
          filename: dto.filename || 'estimate.xlsx',
          fileBase64: dto.fileBase64,
          sheetName: dto.sheetName,
          columnMapping: dto.columnMapping,
        });

    const links = await this.resolveSiteAndProject(companyId, dto.projectId, dto.siteId);
    const estimateNumber = await this.nextSeqNumber(companyId, 'EST', () =>
      this.prisma.constructionEstimate.count({ where: { companyId } }),
    );

    const normalized = this.normalizeEstimateItems(preview.items || []);
    const gstPercent = Number(dto.gstPercent ?? 0);
    // Preserve imported explicit amounts accurately
    const totals = this.recomputeEstimateTotals(normalized, gstPercent);

    const created = await this.prisma.constructionEstimate.create({
      data: {
        companyId,
        estimateNumber,
        title: String(dto.title || preview.detectedTitle || 'Imported Construction Estimate').trim(),
        estimateType: dto.estimateType || 'NEW_CONSTRUCTION',
        customerId: dto.customerId || null,
        clientName: dto.clientName?.trim() || null,
        projectId: links.projectId,
        siteId: links.siteId,
        siteAddress: dto.siteAddress?.trim() || null,
        buildingType: dto.buildingType?.trim() || null,
        numberOfFloors: dto.numberOfFloors != null ? Number(dto.numberOfFloors) : 2,
        preparedById: actorUserId,
        gstPercent,
        subtotal: totals.subtotal,
        percentageAdditions: totals.percentageAdditions,
        gstAmount: totals.gstAmount,
        grandTotal: totals.grandTotal,
        sourceFilename: preview.filename || null,
        importWarnings: preview.warnings || [],
        items: { create: totals.computedItems },
      },
      include: { items: { orderBy: { sortOrder: 'asc' } }, project: true, site: true, customer: true },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ConstructionEstimate',
      entityId: created.id,
      action: 'IMPORTED_FROM_EXCEL',
      afterData: {
        estimateNumber: created.estimateNumber,
        sourceFilename: created.sourceFilename,
        itemCount: totals.computedItems.length,
        grandTotal: created.grandTotal,
      },
    });

    return created;
  }

  // =========================================================================
  // 13 CALCULATOR & ESTIMATION REPORTS
  // =========================================================================

  async getCalculatorReports(
    companyId: string,
    reportType: string,
    filters?: { projectId?: string; siteId?: string },
  ) {
    const projectId = filters?.projectId || undefined;
    const siteId = filters?.siteId || undefined;

    const [calcs, boqs, estimates] = await Promise.all([
      this.prisma.calculatorCalculation.findMany({
        where: { companyId, ...(projectId ? { projectId } : {}), ...(siteId ? { siteId } : {}) },
        include: {
          project: { select: { id: true, code: true, name: true } },
          site: { select: { id: true, code: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.calculatorBoq.findMany({
        where: { companyId, ...(projectId ? { projectId } : {}), ...(siteId ? { siteId } : {}) },
        include: {
          project: { select: { id: true, code: true, name: true } },
          site: { select: { id: true, code: true, name: true } },
          items: { orderBy: { sortOrder: 'asc' } },
        },
      }),
      this.prisma.constructionEstimate.findMany({
        where: { companyId, ...(projectId ? { projectId } : {}), ...(siteId ? { siteId } : {}) },
        include: {
          project: { select: { id: true, code: true, name: true } },
          site: { select: { id: true, code: true, name: true } },
          customer: { select: { id: true, code: true, name: true } },
          items: { orderBy: { sortOrder: 'asc' } },
        },
      }),
    ]);

    const aggregateMaterials = (keywordFilter?: string[]) => {
      const map = new Map<string, { itemName: string; unit: string; baseQty: number; wastageQty: number; finalQty: number; cost: number }>();
      for (const c of calcs) {
        const mats = Array.isArray(c.materialLines) ? c.materialLines : [];
        for (const m of mats as any[]) {
          const name = String(m.itemName || 'Material');
          if (keywordFilter && !keywordFilter.some((k) => name.toLowerCase().includes(k))) continue;
          const key = `${name.toLowerCase()}::${m.unit}`;
          const cur = map.get(key) || { itemName: name, unit: m.unit || 'NOS', baseQty: 0, wastageQty: 0, finalQty: 0, cost: 0 };
          cur.baseQty = roundQty(cur.baseQty + Number(m.baseQuantity || m.finalQuantity || 0), 3);
          cur.wastageQty = roundQty(cur.wastageQty + Number(m.wastageQuantity || 0), 3);
          cur.finalQty = roundQty(cur.finalQty + Number(m.finalQuantity || 0), 3);
          cur.cost = roundInr(cur.cost + Number(m.amount || 0));
          map.set(key, cur);
        }
      }
      return Array.from(map.values());
    };

    switch (reportType) {
      case 'MATERIAL_QUANTITY':
      case 'MATERIAL_COST':
      case 'PROJECT_MATERIAL_ESTIMATE': {
        const rows = aggregateMaterials();
        return {
          reportType,
          rows,
          totalCost: roundInr(rows.reduce((s, r) => s + r.cost, 0)),
        };
      }
      case 'CEMENT_REQUIREMENT': {
        const rows = aggregateMaterials(['cement', 'opc', 'ppc']);
        return { reportType, rows, totalCost: roundInr(rows.reduce((s, r) => s + r.cost, 0)) };
      }
      case 'SAND_REQUIREMENT': {
        const rows = aggregateMaterials(['sand', 'm-sand', 'river sand']);
        return { reportType, rows, totalCost: roundInr(rows.reduce((s, r) => s + r.cost, 0)) };
      }
      case 'MASONRY_REQUIREMENT': {
        const rows = aggregateMaterials(['block', 'brick', 'stone', 'aac', 'laterite']);
        return { reportType, rows, totalCost: roundInr(rows.reduce((s, r) => s + r.cost, 0)) };
      }
      case 'STEEL_REQUIREMENT': {
        const rows = aggregateMaterials(['steel', 'tmt', 'bar', 'rebar', 'binding wire']);
        return { reportType, rows, totalCost: roundInr(rows.reduce((s, r) => s + r.cost, 0)) };
      }
      case 'WALL_WISE': {
        const wallCalcs = calcs.filter((c) => ['WALL', 'BLOCKWORK', 'BRICKWORK', 'STONE_MASONRY', 'PLASTER'].includes(c.calculatorType));
        const rows = wallCalcs.map((c) => {
          const sum = (c.resultsSummary || {}) as Record<string, any>;
          return {
            calcNumber: c.calcNumber,
            title: c.title,
            calculatorType: c.calculatorType,
            wallReference: c.wallReference || '-',
            floorName: c.floorName || '-',
            roomName: c.roomName || '-',
            grossAreaSqFt: sum.grossWallAreaSqFt ?? sum.grossAreaSqFt ?? 0,
            openingDeductionSqFt: sum.totalOpeningAreaSqFt ?? sum.openingDeductionSqFt ?? 0,
            netAreaSqFt: sum.netWallAreaSqFt ?? sum.netAreaSqFt ?? 0,
            materialCost: Number(c.totalMaterialCost),
            labourCost: Number(c.totalLabourCost),
            totalCost: Number(c.grandTotal),
          };
        });
        return { reportType, rows, totalCost: roundInr(rows.reduce((s, r) => s + r.totalCost, 0)) };
      }
      case 'FLOOR_WISE_BOQ': {
        const floorMap = new Map<string, { floorName: string; itemCount: number; materialCost: number; labourCost: number; totalCost: number }>();
        for (const b of boqs) {
          for (const it of b.items) {
            const fl = it.floorName || 'Unassigned Floor';
            const cur = floorMap.get(fl) || { floorName: fl, itemCount: 0, materialCost: 0, labourCost: 0, totalCost: 0 };
            cur.itemCount += 1;
            if (it.category === 'LABOUR') cur.labourCost = roundInr(cur.labourCost + Number(it.amount));
            else cur.materialCost = roundInr(cur.materialCost + Number(it.amount));
            cur.totalCost = roundInr(cur.totalCost + Number(it.amount));
            floorMap.set(fl, cur);
          }
        }
        for (const e of estimates) {
          for (const it of e.items) {
            if (it.isSectionHeader || it.isSubtotalRow) continue;
            const fl = it.floorName || 'General / All Floors';
            const cur = floorMap.get(fl) || { floorName: fl, itemCount: 0, materialCost: 0, labourCost: 0, totalCost: 0 };
            cur.itemCount += 1;
            cur.totalCost = roundInr(cur.totalCost + Number(it.amount));
            floorMap.set(fl, cur);
          }
        }
        const rows = Array.from(floorMap.values());
        return { reportType, rows, totalCost: roundInr(rows.reduce((s, r) => s + r.totalCost, 0)) };
      }
      case 'LABOUR_COST': {
        const lMap = new Map<string, { trade: string; totalManDays: number; overtimeHours: number; totalCost: number }>();
        for (const c of calcs) {
          const labs = Array.isArray(c.labourLines) ? c.labourLines : [];
          for (const l of labs as any[]) {
            const trade = l.trade || 'Worker';
            const cur = lMap.get(trade) || { trade, totalManDays: 0, overtimeHours: 0, totalCost: 0 };
            cur.totalManDays = roundQty(cur.totalManDays + Number(l.workers || 1) * Number(l.days || 1), 2);
            cur.overtimeHours = roundQty(cur.overtimeHours + Number(l.overtimeHours || 0), 2);
            cur.totalCost = roundInr(cur.totalCost + Number(l.totalCost || 0));
            lMap.set(trade, cur);
          }
        }
        const rows = Array.from(lMap.values());
        return { reportType, rows, totalCost: roundInr(rows.reduce((s, r) => s + r.totalCost, 0)) };
      }
      case 'MATERIAL_SHORTAGE': {
        if (boqs.length > 0) {
          const allChecks = await Promise.all(boqs.slice(0, 5).map((b) => this.checkBoqInventoryShortage(companyId, b.id, siteId)));
          const rows = allChecks.flatMap((chk) =>
            chk.lines.map((l) => ({ source: chk.boqNumber, ...l })),
          );
          return { reportType, rows, totalCost: roundInr(rows.reduce((s, r) => s + r.estimatedPurchaseCost, 0)) };
        }
        if (estimates.length > 0) {
          const chk = await this.checkEstimateInventoryShortage(companyId, estimates[0].id, siteId);
          return {
            reportType,
            rows: chk.lines.map((l) => ({ source: chk.estimateNumber, ...l })),
            totalCost: chk.totalShortageValue,
          };
        }
        return { reportType, rows: [], totalCost: 0 };
      }
      case 'ESTIMATED_VS_ACTUAL': {
        const projects = await this.prisma.project.findMany({
          where: { companyId, ...(projectId ? { id: projectId } : {}) },
          select: { id: true, code: true, name: true, budgetAmount: true },
        });
        const [purchases, labourPayments, siteExpenses] = await Promise.all([
          this.prisma.materialPurchaseInvoice.findMany({
            where: { companyId, ...(projectId ? { projectId } : {}), ...(siteId ? { siteId } : {}) },
            select: { projectId: true, totalAmount: true },
          }),
          this.prisma.labourPayment.findMany({
            where: { companyId, ...(projectId ? { projectId } : {}), ...(siteId ? { siteId } : {}) },
            select: { projectId: true, amount: true },
          }),
          this.prisma.siteExpense.findMany({
            where: { companyId, status: { not: 'REVERSED' }, ...(projectId ? { projectId } : {}), ...(siteId ? { siteId } : {}) },
            select: { projectId: true, amount: true },
          }),
        ]);

        const rows = projects.map((p) => {
          const estFromCalcs = calcs.filter((c) => c.projectId === p.id).reduce((s, c) => s + Number(c.grandTotal), 0);
          const estFromEst = estimates.filter((e) => e.projectId === p.id).reduce((s, e) => s + Number(e.grandTotal), 0);
          const estimatedTotal = roundInr(estFromEst || estFromCalcs || Number(p.budgetAmount || 0));
          const actMat = purchases.filter((x) => x.projectId === p.id).reduce((s, x) => s + Number(x.totalAmount), 0);
          const actLab = labourPayments.filter((x) => x.projectId === p.id).reduce((s, x) => s + Number(x.amount), 0);
          const actExp = siteExpenses.filter((x) => x.projectId === p.id).reduce((s, x) => s + Number(x.amount), 0);
          const actualTotal = roundInr(actMat + actLab + actExp);
          return {
            projectCode: p.code,
            projectName: p.name,
            estimatedCost: estimatedTotal,
            actualMaterialCost: roundInr(actMat),
            actualLabourCost: roundInr(actLab),
            actualOtherExpenses: roundInr(actExp),
            actualTotalCost: actualTotal,
            variance: roundInr(estimatedTotal - actualTotal),
          };
        });
        return {
          reportType,
          rows,
          totalCost: roundInr(rows.reduce((s, r) => s + r.actualTotalCost, 0)),
        };
      }
      case 'COMPLETE_PROJECT_ESTIMATE':
      default: {
        const rows = estimates.map((e) => ({
          estimateNumber: e.estimateNumber,
          title: e.title,
          estimateType: e.estimateType,
          clientName: e.customer?.name || e.clientName || '-',
          project: e.project ? `${e.project.code} — ${e.project.name}` : '-',
          status: e.status,
          subtotal: Number(e.subtotal),
          percentageAdditions: Number(e.percentageAdditions),
          gstAmount: Number(e.gstAmount),
          grandTotal: Number(e.grandTotal),
        }));
        return {
          reportType: 'COMPLETE_PROJECT_ESTIMATE',
          rows,
          totalCost: roundInr(rows.reduce((s, r) => s + r.grandTotal, 0)),
        };
      }
    }
  }
}
