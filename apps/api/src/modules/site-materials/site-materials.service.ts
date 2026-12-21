import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InventoryValuationMethod,
  MaterialApprovalStatus,
  MaterialReturnType,
  MaterialWastageReason,
  PaymentMode,
  PurchaseDestinationType,
  StockMovementType,
} from '@prisma/client';
import { calculateGstBreakdown, Permission, roundMoney } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { AccountingService } from '../accounting/accounting.service';
import { InventoryService } from '../inventory/inventory.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';

export type SiteMaterialReportType =
  | 'PURCHASE'
  | 'RECEIVING'
  | 'ISSUE'
  | 'CONSUMPTION'
  | 'AVAILABLE_STOCK'
  | 'RETURN'
  | 'WASTAGE'
  | 'SUPPLIER_PURCHASE'
  | 'MATERIAL_COST'
  | 'STOCK_VALUATION'
  | 'BUDGET_VS_ACTUAL'
  | 'MOVEMENT_LEDGER';

@Injectable()
export class SiteMaterialsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly accounting: AccountingService,
    private readonly inventory: InventoryService,
  ) {}

  private async ensureSiteWithWarehouse(companyId: string, siteId: string) {
    const site = await this.prisma.site.findFirst({
      where: { id: siteId, companyId },
      include: {
        project: { select: { id: true, code: true, name: true, budgetAmount: true, projectCategory: true, status: true, progressPercent: true } },
        warehouse: true,
        siteManager: { select: { id: true, fullName: true } },
      },
    });
    if (!site) throw new NotFoundException('Site not found in company');

    if (site.warehouse) return { site, warehouse: site.warehouse };

    const wh = await this.prisma.warehouse.create({
      data: {
        companyId,
        code: `WH-${site.code}`,
        name: `${site.name} Site Store`,
        type: 'SITE',
        siteId: site.id,
      },
    });
    return { site, warehouse: wh };
  }

  private async nextSeqNumber(
    companyId: string,
    prefix: string,
    countFn: () => Promise<number>,
  ): Promise<string> {
    const yr = new Date().getFullYear();
    const count = await countFn();
    return `${prefix}-${yr}-${String(count + 1).padStart(4, '0')}`;
  }

  private async resolveValuationUnitCost(
    companyId: string,
    warehouseId: string,
    materialId: string,
    qtyToValue: number,
  ): Promise<number> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { inventoryValuationMethod: true },
    });
    const bal = await this.prisma.inventoryBalance.findUnique({
      where: {
        companyId_warehouseId_materialId: { companyId, warehouseId, materialId },
      },
    });
    const wac = Number(bal?.averageCost ?? 0);

    if (company?.inventoryValuationMethod !== InventoryValuationMethod.FIFO || qtyToValue <= 0) {
      return roundMoney(wac);
    }

    // FIFO layer replay from actual StockMovement records
    const movements = await this.prisma.stockMovement.findMany({
      where: { companyId, warehouseId, materialId },
      orderBy: { createdAt: 'asc' },
    });
    const layers: Array<{ qty: number; unitCost: number }> = [];
    for (const m of movements) {
      const delta = Number(m.quantityDelta);
      if (delta > 0) {
        layers.push({ qty: delta, unitCost: Number(m.unitCost) });
      } else if (delta < 0) {
        let out = Math.abs(delta);
        while (out > 0 && layers.length > 0) {
          if (layers[0].qty <= out) {
            out -= layers[0].qty;
            layers.shift();
          } else {
            layers[0].qty -= out;
            out = 0;
          }
        }
      }
    }

    if (layers.length === 0) return roundMoney(wac);
    let rem = qtyToValue;
    let totalCost = 0;
    let consumed = 0;
    for (const layer of layers) {
      if (rem <= 0) break;
      const take = Math.min(rem, layer.qty);
      totalCost += take * layer.unitCost;
      consumed += take;
      rem -= take;
    }
    return consumed > 0 ? roundMoney(totalCost / consumed) : roundMoney(wac);
  }

  async listCompanySites(companyId: string) {
    return this.prisma.site.findMany({
      where: { companyId, isActive: true },
      include: {
        project: { select: { id: true, code: true, name: true, projectCategory: true, status: true, progressPercent: true } },
        warehouse: { select: { id: true, code: true, name: true } },
        siteManager: { select: { id: true, fullName: true } },
      },
      orderBy: [{ project: { createdAt: 'desc' } }, { createdAt: 'asc' }],
    });
  }

  // 1. SITE-WISE MATERIAL DASHBOARD + TABLE + MOVEMENT HISTORY + ALERTS
  async getSiteDashboard(
    companyId: string,
    siteId: string,
    filters?: {
      fromDate?: string;
      toDate?: string;
      category?: string;
      supplierId?: string;
      search?: string;
    },
  ) {
    const { site, warehouse } = await this.ensureSiteWithWarehouse(companyId, siteId);

    const fromDt = filters?.fromDate ? new Date(`${filters.fromDate.slice(0, 10)}T00:00:00.000Z`) : null;
    const toDt = filters?.toDate ? new Date(`${filters.toDate.slice(0, 10)}T23:59:59.999Z`) : null;

    const [
      company,
      materials,
      centralWh,
      siteBalances,
      centralBalances,
      purchaseInvoices,
      supplierPayments,
      pos,
      grns,
      issues,
      consumptions,
      returns,
      wastages,
      adjustments,
      transfers,
      siteConfigs,
      movements,
      reversedJournals,
    ] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: companyId } }),
      this.prisma.material.findMany({ where: { companyId, isActive: true }, orderBy: { name: 'asc' } }),
      this.prisma.warehouse.findFirst({ where: { companyId, type: 'CENTRAL' } }),
      this.prisma.inventoryBalance.findMany({ where: { companyId, warehouseId: warehouse.id } }),
      this.prisma.inventoryBalance.findMany({
        where: { companyId, warehouse: { type: 'CENTRAL' } },
      }),
      this.prisma.materialPurchaseInvoice.findMany({
        where: {
          companyId,
          siteId,
          ...(filters?.supplierId ? { supplierId: filters.supplierId } : {}),
          ...(fromDt || toDt
            ? {
                purchaseDate: {
                  ...(fromDt ? { gte: fromDt } : {}),
                  ...(toDt ? { lte: toDt } : {}),
                },
              }
            : {}),
        },
        include: { supplier: true, items: { include: { material: true } }, payments: true },
        orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.supplierPayment.findMany({
        where: {
          companyId,
          siteId,
          ...(filters?.supplierId ? { supplierId: filters.supplierId } : {}),
        },
        include: { supplier: true, purchaseInvoice: { select: { purchaseNumber: true, invoiceNumber: true } } },
        orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.purchaseOrder.findMany({
        where: {
          companyId,
          siteId,
          status: { not: 'CANCELLED' },
          ...(filters?.supplierId ? { supplierId: filters.supplierId } : {}),
        },
        include: { supplier: true, items: { include: { material: true } } },
        orderBy: { orderDate: 'desc' },
      }),
      this.prisma.goodsReceiptNote.findMany({
        where: {
          companyId,
          siteId,
          ...(filters?.supplierId ? { supplierId: filters.supplierId } : {}),
        },
        include: { supplier: true, po: true, items: { include: { material: true } } },
        orderBy: { receivedDate: 'desc' },
      }),
      this.prisma.materialIssue.findMany({
        where: {
          companyId,
          siteId,
          ...(fromDt || toDt
            ? { issueDate: { ...(fromDt ? { gte: fromDt } : {}), ...(toDt ? { lte: toDt } : {}) } }
            : {}),
        },
        include: { material: true },
        orderBy: [{ issueDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.materialConsumption.findMany({
        where: {
          companyId,
          siteId,
          ...(fromDt || toDt
            ? {
                consumptionDate: {
                  ...(fromDt ? { gte: fromDt } : {}),
                  ...(toDt ? { lte: toDt } : {}),
                },
              }
            : {}),
        },
        include: { material: true },
        orderBy: [{ consumptionDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.materialReturn.findMany({
        where: { companyId, siteId },
        include: { material: true, supplier: true },
        orderBy: [{ returnDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.materialWastage.findMany({
        where: { companyId, siteId },
        include: { material: true },
        orderBy: [{ wastageDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.materialStockAdjustment.findMany({
        where: { companyId, siteId },
        include: { material: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.stockTransfer.findMany({
        where: { companyId, siteId },
        include: { fromWarehouse: true, toWarehouse: true, items: { include: { material: true } } },
        orderBy: { transferDate: 'desc' },
      }),
      this.prisma.siteMaterialConfig.findMany({ where: { companyId, siteId } }),
      this.prisma.stockMovement.findMany({
        where: {
          companyId,
          OR: [{ siteId }, { warehouseId: warehouse.id }],
        },
        include: { material: true, warehouse: true },
        orderBy: { createdAt: 'desc' },
        take: 300,
      }),
      this.prisma.journalEntry.findMany({
        where: { companyId, status: 'REVERSED' },
        select: { id: true },
      }),
    ]);

    const reversedJournalSet = new Set(reversedJournals.map((j) => j.id));
    const activePurchaseInvoices = purchaseInvoices.filter(
      (p) => !p.journalEntryId || !reversedJournalSet.has(p.journalEntryId),
    );
    const activeSupplierPayments = supplierPayments.filter(
      (p) => !p.journalEntryId || !reversedJournalSet.has(p.journalEntryId),
    );

    const configMap = new Map(siteConfigs.map((c) => [c.materialId, c]));
    const siteBalMap = new Map(siteBalances.map((b) => [b.materialId, b]));
    const centralBalMap = new Map<string, number>();
    for (const cb of centralBalances) {
      centralBalMap.set(cb.materialId, (centralBalMap.get(cb.materialId) ?? 0) + Number(cb.quantityOnHand));
    }

    // Purchase Invoice total (net of POs without double-counting POs linked to invoices)
    const linkedPoIds = new Set(activePurchaseInvoices.map((p) => p.poId).filter(Boolean) as string[]);
    const standalonePos = pos.filter((po) => !linkedPoIds.has(po.id));

    const invPurchaseTotal = roundMoney(activePurchaseInvoices.reduce((s, p) => s + Number(p.totalAmount), 0));
    const standaloneGrnTotal = roundMoney(
      grns.filter((g) => !linkedPoIds.has(g.poId) && g.approvalStatus === 'APPROVED').reduce((s, g) => s + Number(g.totalAmount), 0),
    );
    const totalMaterialPurchaseAmount = roundMoney(invPurchaseTotal + standaloneGrnTotal);

    const supplierReturnCreditTotal = roundMoney(
      returns
        .filter((r) => r.returnType === 'RETURN_TO_SUPPLIER' && r.approvalStatus === 'APPROVED')
        .reduce((s, r) => s + Number(r.totalValue), 0),
    );

    const totalSupplierPayments = roundMoney(
      activeSupplierPayments.reduce((s, p) => s + Number(p.amount), 0) +
        activePurchaseInvoices
          .filter((inv) => inv.payments.length === 0 && Number(inv.paidAmount) > 0)
          .reduce((s, inv) => s + Number(inv.paidAmount), 0),
    );
    const supplierOutstandingAmount = roundMoney(
      Math.max(0, totalMaterialPurchaseAmount - totalSupplierPayments - supplierReturnCreditTotal),
    );

    // Aggregate per-material dashboard rows
    const materialRowsMap = new Map<
      string,
      {
        materialId: string;
        sku: string;
        name: string;
        category: string;
        unit: string;
        purchasedQty: number;
        orderedQty: number;
        receivedQty: number;
        issuedQty: number;
        consumedQty: number;
        wastageQty: number;
        returnedStoreQty: number;
        returnedSupplierQty: number;
        damagedQty: number;
        availableQty: number;
        centralQty: number;
        unaccountedIssuedQty: number;
        purchaseRate: number;
        totalPurchaseValue: number;
        consumptionValue: number;
        wastageValue: number;
        stockValue: number;
        supplierName: string;
        lastPurchaseDate: string | null;
        reorderLevel: number;
        budgetAmount: number;
      }
    >();

    const getOrCreateRow = (m: any) => {
      let row = materialRowsMap.get(m.id);
      if (!row) {
        const bal = siteBalMap.get(m.id);
        const cfg = configMap.get(m.id);
        const avail = Number(bal?.quantityOnHand ?? 0);
        const avgCost = Number(bal?.averageCost ?? m.standardRate ?? 0);
        row = {
          materialId: m.id,
          sku: m.sku,
          name: m.name,
          category: m.category,
          unit: m.uom,
          purchasedQty: 0,
          orderedQty: 0,
          receivedQty: 0,
          issuedQty: 0,
          consumedQty: 0,
          wastageQty: 0,
          returnedStoreQty: 0,
          returnedSupplierQty: 0,
          damagedQty: 0,
          availableQty: Math.round(avail * 1000) / 1000,
          centralQty: Math.round((centralBalMap.get(m.id) ?? 0) * 1000) / 1000,
          unaccountedIssuedQty: 0,
          purchaseRate: avgCost,
          totalPurchaseValue: 0,
          consumptionValue: 0,
          wastageValue: 0,
          stockValue: roundMoney(avail * avgCost),
          supplierName: '—',
          lastPurchaseDate: null,
          reorderLevel: Number(cfg?.reorderLevel ?? m.reorderLevel ?? 0),
          budgetAmount: Number(cfg?.budgetAmount ?? 0),
        };
        materialRowsMap.set(m.id, row);
      }
      return row;
    };

    // Pre-populate balances at site
    for (const bal of siteBalances) {
      const mat = materials.find((m) => m.id === bal.materialId);
      if (mat) getOrCreateRow(mat);
    }

    for (const inv of purchaseInvoices) {
      const pDate = inv.purchaseDate.toISOString().slice(0, 10);
      for (const it of inv.items) {
        const row = getOrCreateRow(it.material);
        row.purchasedQty = Math.round((row.purchasedQty + Number(it.quantity)) * 1000) / 1000;
        if (inv.purchaseRoute === PurchaseDestinationType.SITE) {
          row.receivedQty = Math.round((row.receivedQty + Number(it.quantity)) * 1000) / 1000;
        }
        row.purchaseRate = Number(it.purchaseRate);
        row.totalPurchaseValue = roundMoney(row.totalPurchaseValue + Number(it.lineTotal));
        row.supplierName = inv.supplier.name;
        if (!row.lastPurchaseDate || pDate > row.lastPurchaseDate) row.lastPurchaseDate = pDate;
      }
    }

    for (const po of standalonePos) {
      const pDate = po.orderDate.toISOString().slice(0, 10);
      for (const it of po.items) {
        const row = getOrCreateRow(it.material);
        row.orderedQty = Math.round((row.orderedQty + Number(it.orderedQty)) * 1000) / 1000;
        row.purchasedQty = Math.round((row.purchasedQty + Number(it.orderedQty)) * 1000) / 1000;
        row.purchaseRate = Number(it.unitRate);
        row.totalPurchaseValue = roundMoney(row.totalPurchaseValue + Number(it.totalAmount));
        row.supplierName = po.supplier.name;
        if (!row.lastPurchaseDate || pDate > row.lastPurchaseDate) row.lastPurchaseDate = pDate;
      }
    }

    for (const grn of grns) {
      for (const it of grn.items) {
        const row = getOrCreateRow(it.material);
        if (grn.approvalStatus === 'APPROVED') {
          row.receivedQty = Math.round((row.receivedQty + Number(it.acceptedQty)) * 1000) / 1000;
        }
        row.damagedQty =
          Math.round((row.damagedQty + Number(it.rejectedQty) + Number(it.damagedQty)) * 1000) /
          1000;
      }
    }

    for (const trf of transfers) {
      if (trf.toWarehouseId === warehouse.id) {
        for (const it of trf.items) {
          const row = getOrCreateRow(it.material);
          row.receivedQty = Math.round((row.receivedQty + Number(it.quantity)) * 1000) / 1000;
        }
      }
    }

    for (const iss of issues) {
      const row = getOrCreateRow(iss.material);
      if (iss.approvalStatus === 'APPROVED') {
        row.issuedQty = Math.round((row.issuedQty + Number(iss.issuedQty)) * 1000) / 1000;
      }
    }

    for (const c of consumptions) {
      const row = getOrCreateRow(c.material);
      if (c.approvalStatus === 'APPROVED') {
        row.consumedQty = Math.round((row.consumedQty + Number(c.consumedQty)) * 1000) / 1000;
        row.consumptionValue = roundMoney(row.consumptionValue + Number(c.totalCost));
      }
    }

    // Legacy consumption StockMovements not originated from MaterialConsumption
    const consMovIds = new Set(consumptions.map((c) => c.movementId).filter(Boolean) as string[]);
    for (const mv of movements) {
      if (mv.movementType === StockMovementType.CONSUMPTION && !consMovIds.has(mv.id)) {
        const row = getOrCreateRow(mv.material);
        const qty = Math.abs(Number(mv.quantityDelta));
        row.consumedQty = Math.round((row.consumedQty + qty) * 1000) / 1000;
        row.consumptionValue = roundMoney(row.consumptionValue + Number(mv.totalCost));
      }
    }

    for (const w of wastages) {
      const row = getOrCreateRow(w.material);
      if (w.approvalStatus === 'APPROVED') {
        row.wastageQty = Math.round((row.wastageQty + Number(w.wastageQty)) * 1000) / 1000;
        row.wastageValue = roundMoney(row.wastageValue + Number(w.totalWastageCost));
      }
    }

    for (const r of returns) {
      const row = getOrCreateRow(r.material);
      if (r.approvalStatus === 'APPROVED') {
        if (r.returnType === MaterialReturnType.RETURN_TO_STORE) {
          row.returnedStoreQty =
            Math.round((row.returnedStoreQty + Number(r.returnQty)) * 1000) / 1000;
        } else {
          row.returnedSupplierQty =
            Math.round((row.returnedSupplierQty + Number(r.returnQty)) * 1000) / 1000;
        }
      }
    }

    // Track issued-from-store unaccounted qty
    const issuedConsumedMap = new Map<string, number>();
    for (const c of consumptions) {
      if (c.issueId && c.approvalStatus === 'APPROVED') {
        issuedConsumedMap.set(
          c.materialId,
          (issuedConsumedMap.get(c.materialId) ?? 0) + Number(c.consumedQty),
        );
      }
    }
    const issuedWastageMap = new Map<string, number>();
    for (const w of wastages) {
      if (!w.deductFromStoreStock && w.approvalStatus === 'APPROVED') {
        issuedWastageMap.set(
          w.materialId,
          (issuedWastageMap.get(w.materialId) ?? 0) + Number(w.wastageQty),
        );
      }
    }

    let rows = Array.from(materialRowsMap.values()).map((r) => {
      const consumedFromIssued = issuedConsumedMap.get(r.materialId) ?? 0;
      const wastedFromIssued = issuedWastageMap.get(r.materialId) ?? 0;
      const unaccounted = Math.max(
        0,
        Math.round(
          (r.issuedQty - consumedFromIssued - r.returnedStoreQty - wastedFromIssued) * 1000,
        ) / 1000,
      );
      return { ...r, unaccountedIssuedQty: unaccounted };
    });

    if (filters?.category) {
      rows = rows.filter((r) => r.category.toUpperCase() === filters.category!.toUpperCase());
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.sku.toLowerCase().includes(q) ||
          r.supplierName.toLowerCase().includes(q),
      );
    }

    // 11 Summary Cards
    const summary = {
      totalMaterialPurchaseAmount,
      totalMaterialReceivedQty: roundMoney(rows.reduce((s, r) => s + r.receivedQty, 0)),
      totalMaterialIssuedQty: roundMoney(rows.reduce((s, r) => s + r.issuedQty, 0)),
      totalMaterialConsumedQty: roundMoney(rows.reduce((s, r) => s + r.consumedQty, 0)),
      totalMaterialConsumedCost: roundMoney(rows.reduce((s, r) => s + r.consumptionValue, 0)),
      availableMaterialStockQty: roundMoney(rows.reduce((s, r) => s + r.availableQty, 0)),
      totalMaterialReturnsQty: roundMoney(
        rows.reduce((s, r) => s + r.returnedStoreQty + r.returnedSupplierQty, 0),
      ),
      totalMaterialWastageQty: roundMoney(rows.reduce((s, r) => s + r.wastageQty, 0)),
      materialWastageCost: roundMoney(rows.reduce((s, r) => s + r.wastageValue, 0)),
      totalSupplierPayments,
      supplierOutstandingAmount,
      currentStockValue: roundMoney(rows.reduce((s, r) => s + r.stockValue, 0)),
      valuationMethod: company?.inventoryValuationMethod || 'WEIGHTED_AVERAGE',
      totalMaterialBudget: roundMoney(
        siteConfigs.reduce((s, c) => s + Number(c.budgetAmount), 0) ||
          Number(site.project.budgetAmount || 0),
      ),
    };

    // 10 Automatic Alerts (Section 12)
    const alerts: Array<{ type: string; severity: 'HIGH' | 'MEDIUM'; message: string }> = [];
    for (const r of rows) {
      if (r.reorderLevel > 0 && r.availableQty <= r.reorderLevel) {
        alerts.push({
          type: 'LOW_STOCK',
          severity: 'HIGH',
          message: `Low stock: ${r.name} available ${r.availableQty} ${r.unit} (reorder level ${r.reorderLevel})`,
        });
      }
      if (r.availableQty <= 0 && (r.orderedQty > 0 || r.issuedQty > 0)) {
        alerts.push({
          type: 'MATERIAL_SHORTAGE',
          severity: 'HIGH',
          message: `Material shortage at site store for ${r.name} (0 ${r.unit} available)`,
        });
      }
      if (r.receivedQty > 0 && r.wastageQty > r.receivedQty * 0.05) {
        alerts.push({
          type: 'EXCESSIVE_WASTAGE',
          severity: 'HIGH',
          message: `Excessive wastage on ${r.name}: ${r.wastageQty} / ${r.receivedQty} ${r.unit} (>5%)`,
        });
      }
      if (r.unaccountedIssuedQty > 0) {
        alerts.push({
          type: 'STOCK_MISMATCH',
          severity: 'MEDIUM',
          message: `Unaccounted issued material for ${r.name}: ${r.unaccountedIssuedQty} ${r.unit} issued not yet consumed/returned`,
        });
      }
    }
    const pendingGrns = grns.filter((g) => g.approvalStatus === 'PENDING').length;
    if (pendingGrns > 0) {
      alerts.push({
        type: 'PENDING_GRN_APPROVAL',
        severity: 'MEDIUM',
        message: `${pendingGrns} GRN(s) awaiting Site Supervisor approval before usable stock increases`,
      });
    }
    const unapprovedIssues = issues.filter((i) => i.approvalStatus === 'PENDING').length;
    if (unapprovedIssues > 0) {
      alerts.push({
        type: 'UNAPPROVED_MATERIAL_ISSUE',
        severity: 'MEDIUM',
        message: `${unapprovedIssues} unapproved Material Issue request(s)`,
      });
    }
    if (supplierOutstandingAmount > 0) {
      alerts.push({
        type: 'SUPPLIER_PAYMENT_DUE',
        severity: 'MEDIUM',
        message: `Supplier payments due at site: Rs.${supplierOutstandingAmount.toLocaleString('en-IN')}`,
      });
    }
    if (summary.totalMaterialBudget > 0 && totalMaterialPurchaseAmount > summary.totalMaterialBudget) {
      alerts.push({
        type: 'BUDGET_EXCEEDED',
        severity: 'HIGH',
        message: `Material purchases exceed site budget (${totalMaterialPurchaseAmount} > ${summary.totalMaterialBudget})`,
      });
    }
    const now = new Date();
    const overduePos = pos.filter(
      (po) =>
        ['APPROVED', 'PARTIALLY_RECEIVED'].includes(po.status) &&
        po.expectedDeliveryDate &&
        po.expectedDeliveryDate < now,
    );
    if (overduePos.length > 0) {
      alerts.push({
        type: 'MISSING_DELIVERY',
        severity: 'HIGH',
        message: `${overduePos.length} approved Purchase Order(s) past expected delivery date`,
      });
    }
    const pendingReconciliations =
      returns.filter((r) => r.approvalStatus === 'PENDING').length +
      wastages.filter((w) => w.approvalStatus === 'PENDING').length +
      adjustments.filter((a) => a.approvalStatus === 'PENDING').length;
    if (pendingReconciliations > 0) {
      alerts.push({
        type: 'PENDING_STOCK_RECONCILIATION',
        severity: 'MEDIUM',
        message: `${pendingReconciliations} Return / Wastage / Stock Adjustment approval(s) pending`,
      });
    }

    // Unified Movement History (Section 11)
    const history = [
      ...purchaseInvoices.map((p) => ({
        id: p.id,
        eventType: 'PURCHASE',
        refNumber: p.purchaseNumber,
        date: p.purchaseDate.toISOString().slice(0, 10),
        materialName: p.items.map((i) => `${i.material.name} (${i.quantity} ${i.unit})`).join(', '),
        quantity: p.items.reduce((s, i) => s + Number(i.quantity), 0),
        unit: p.items[0]?.unit || '-',
        source: p.supplier.name,
        destination: p.purchaseRoute === 'SITE' ? site.name : centralWh?.name || 'Central Warehouse',
        status: p.paymentStatus,
        amount: Number(p.totalAmount),
        docUrl: p.invoiceAttachmentUrl,
      })),
      ...grns.map((g) => ({
        id: g.id,
        eventType: 'GRN',
        refNumber: g.grnNumber,
        date: g.receivedDate.toISOString().slice(0, 10),
        materialName: g.items.map((i) => `${i.material.name} (${i.acceptedQty})`).join(', '),
        quantity: g.items.reduce((s, i) => s + Number(i.acceptedQty), 0),
        unit: g.items[0]?.material?.uom || '-',
        source: g.supplier.name,
        destination: site.name,
        status: g.approvalStatus,
        amount: Number(g.totalAmount),
        docUrl: g.photoUrls?.[0] || null,
      })),
      ...issues.map((i) => ({
        id: i.id,
        eventType: 'MATERIAL_ISSUE',
        refNumber: i.issueNumber,
        date: i.issueDate.toISOString().slice(0, 10),
        materialName: i.material.name,
        quantity: Number(i.issuedQty),
        unit: i.unit,
        source: warehouse.name,
        destination: `${i.workActivity}${i.floorArea ? ` (${i.floorArea})` : ''} -> ${i.issuedTo}`,
        status: i.approvalStatus,
        amount: 0,
        docUrl: null,
      })),
      ...consumptions.map((c) => ({
        id: c.id,
        eventType: 'CONSUMPTION',
        refNumber: c.consumptionNumber,
        date: c.consumptionDate.toISOString().slice(0, 10),
        materialName: c.material.name,
        quantity: Number(c.consumedQty),
        unit: c.unit,
        source: c.issueId ? 'Issued Crew Stock' : warehouse.name,
        destination: `${c.workActivity}${c.floorArea ? ` (${c.floorArea})` : ''}`,
        status: c.approvalStatus,
        amount: Number(c.totalCost),
        docUrl: null,
      })),
      ...returns.map((r) => ({
        id: r.id,
        eventType: r.returnType,
        refNumber: r.returnNumber,
        date: r.returnDate.toISOString().slice(0, 10),
        materialName: r.material.name,
        quantity: Number(r.returnQty),
        unit: r.material.uom,
        source: r.returnType === 'RETURN_TO_STORE' ? 'Site Crew' : warehouse.name,
        destination:
          r.returnType === 'RETURN_TO_STORE' ? warehouse.name : r.supplier?.name || 'Supplier',
        status: r.approvalStatus,
        amount: Number(r.totalValue),
        docUrl: null,
      })),
      ...wastages.map((w) => ({
        id: w.id,
        eventType: w.reason === 'HANDLING_DAMAGE' || w.reason === 'STORAGE_DAMAGE' ? 'DAMAGE' : 'WASTAGE',
        refNumber: w.wastageNumber,
        date: w.wastageDate.toISOString().slice(0, 10),
        materialName: w.material.name,
        quantity: Number(w.wastageQty),
        unit: w.unit,
        source: w.workActivity,
        destination: w.reason,
        status: w.approvalStatus,
        amount: Number(w.totalWastageCost),
        docUrl: w.photoUrls?.[0] || null,
      })),
      ...adjustments.map((a) => ({
        id: a.id,
        eventType: 'STOCK_ADJUSTMENT',
        refNumber: a.adjustmentNumber,
        date: a.adjustmentDate.toISOString().slice(0, 10),
        materialName: a.material.name,
        quantity: Number(a.quantityDelta),
        unit: a.material.uom,
        source: warehouse.name,
        destination: a.reason,
        status: a.approvalStatus,
        amount: 0,
        docUrl: null,
      })),
      ...transfers.map((t) => ({
        id: t.id,
        eventType: 'WAREHOUSE_TRANSFER',
        refNumber: t.transferNumber,
        date: t.transferDate.toISOString().slice(0, 10),
        materialName: t.items.map((i) => `${i.material.name} (${i.quantity})`).join(', '),
        quantity: t.items.reduce((s, i) => s + Number(i.quantity), 0),
        unit: t.items[0]?.material?.uom || '-',
        source: t.fromWarehouse.name,
        destination: t.toWarehouse.name,
        status: 'COMPLETED',
        amount: t.items.reduce((s, i) => s + Number(i.quantity) * Number(i.unitCost), 0),
        docUrl: null,
      })),
    ].sort((a, b) => b.date.localeCompare(a.date));

    return {
      site: {
        id: site.id,
        code: site.code,
        name: site.name,
        address: site.address,
        city: site.city,
        stateCode: site.stateCode,
        project: site.project,
        warehouse: { id: warehouse.id, code: warehouse.code, name: warehouse.name },
        centralWarehouse: centralWh ? { id: centralWh.id, code: centralWh.code, name: centralWh.name } : null,
      },
      summary,
      alerts,
      materialTable: rows,
      purchaseInvoices: activePurchaseInvoices,
      supplierPayments: activeSupplierPayments,
      purchaseOrders: pos,
      grns,
      issues,
      consumptions,
      returns,
      wastages,
      adjustments,
      movementHistory: history,
    };
  }

  // 2. MATERIAL PURCHASE INVOICE (Direct to Site OR Central Warehouse + Partial/Paid Accounting)
  async recordMaterialPurchase(
    companyId: string,
    user: AuthUser,
    dto: {
      purchaseDate: string;
      siteId: string;
      supplierId: string;
      purchaseRoute?: PurchaseDestinationType;
      poId?: string;
      invoiceNumber?: string;
      invoiceAttachmentUrl?: string;
      transportCharges?: number;
      loadingUnloading?: number;
      discountAmount?: number;
      paymentMode?: PaymentMode;
      paidNowAmount?: number;
      notes?: string;
      items: Array<{
        materialId: string;
        brand?: string;
        specification?: string;
        quantity: number;
        purchaseRate: number;
        discount?: number;
        gstRate?: number;
      }>;
    },
  ) {
    if (!dto.items?.length) throw new BadRequestException('At least one purchase item is required');
    const { site, warehouse } = await this.ensureSiteWithWarehouse(companyId, dto.siteId);
    const [company, supplier, centralWh] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: companyId } }),
      this.prisma.supplier.findFirst({ where: { id: dto.supplierId, companyId } }),
      this.prisma.warehouse.findFirst({ where: { companyId, type: 'CENTRAL' } }),
    ]);
    if (!company || !supplier) throw new NotFoundException('Company or Supplier not found');

    const route = dto.purchaseRoute ?? PurchaseDestinationType.SITE;
    const destWarehouseId =
      route === PurchaseDestinationType.CENTRAL_WAREHOUSE && centralWh ? centralWh.id : warehouse.id;
    const pDate = new Date(`${dto.purchaseDate.slice(0, 10)}T00:00:00.000Z`);
    const transport = roundMoney(dto.transportCharges ?? 0);
    const loading = roundMoney(dto.loadingUnloading ?? 0);
    const overallDisc = roundMoney(dto.discountAmount ?? 0);

    return this.prisma.$transaction(async (tx) => {
      let itemTaxableSum = 0;
      let cgstTotal = 0;
      let sgstTotal = 0;
      let igstTotal = 0;
      const lineItems: any[] = [];

      for (const raw of dto.items) {
        if (raw.quantity <= 0 || raw.purchaseRate < 0) {
          throw new BadRequestException('Quantity must be positive and rate non-negative');
        }
        const mat = await tx.material.findFirst({ where: { id: raw.materialId, companyId } });
        if (!mat) throw new NotFoundException(`Material ${raw.materialId} not found`);

        const gross = roundMoney(raw.quantity * raw.purchaseRate);
        const disc = roundMoney(Math.min(gross, raw.discount ?? 0));
        const net = roundMoney(gross - disc);
        const gstRate = raw.gstRate ?? Number(mat.gstRate ?? company.defaultGstRate ?? 18);
        const gst = calculateGstBreakdown(net, gstRate, company.stateCode, supplier.stateCode);

        itemTaxableSum = roundMoney(itemTaxableSum + gst.taxableAmount);
        cgstTotal = roundMoney(cgstTotal + gst.cgstAmount);
        sgstTotal = roundMoney(sgstTotal + gst.sgstAmount);
        igstTotal = roundMoney(igstTotal + gst.igstAmount);

        lineItems.push({
          materialId: mat.id,
          brand: raw.brand?.trim() || null,
          specification: raw.specification?.trim() || null,
          quantity: raw.quantity,
          unit: mat.uom,
          purchaseRate: raw.purchaseRate,
          discount: disc,
          gstRate,
          gstAmount: gst.totalTax,
          lineTotal: gst.totalAmount,
          netTaxable: net,
        });
      }

      const landedAssetCost = roundMoney(
        Math.max(0, itemTaxableSum - overallDisc + transport + loading),
      );
      const gstAmount = roundMoney(cgstTotal + sgstTotal + igstTotal);
      const totalAmount = roundMoney(landedAssetCost + gstAmount);
      const paidNow = roundMoney(Math.min(totalAmount, Math.max(0, dto.paidNowAmount ?? 0)));
      const paymentStatus =
        paidNow >= totalAmount ? 'PAID' : paidNow > 0 ? 'PARTIAL' : 'UNPAID';

      const purchaseNumber = await this.nextSeqNumber(companyId, 'PUR', () =>
        tx.materialPurchaseInvoice.count({ where: { companyId } }),
      );

      // Update inventory stock at destination warehouse allocating landed cost proportionally (excluding recoverable GST)
      const landedMultiplier = itemTaxableSum > 0 ? landedAssetCost / itemTaxableSum : 1;
      for (const li of lineItems) {
        const effUnitCost =
          li.quantity > 0 ? roundMoney((li.netTaxable * landedMultiplier) / li.quantity) : li.purchaseRate;
        await this.inventory.applyMovement(tx, {
          companyId,
          movementType: StockMovementType.DIRECT_PURCHASE,
          warehouseId: destWarehouseId,
          materialId: li.materialId,
          projectId: site.projectId,
          siteId: site.id,
          quantityDelta: li.quantity,
          unitCost: effUnitCost,
          referenceType: 'MaterialPurchaseInvoice',
          referenceId: purchaseNumber,
          reason: `Purchase ${purchaseNumber} (${supplier.name})`,
          createdById: user.userId,
        });
      }

      const jv = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: pDate,
          projectId: site.projectId,
          siteId: site.id,
          sourceType: 'MATERIAL_PURCHASE',
          sourceId: purchaseNumber,
          narration: `Material Purchase ${purchaseNumber} from ${supplier.name}`,
          createdById: user.userId,
          lines: [
            { accountCode: '1100', debit: landedAssetCost, credit: 0 },
            { accountCode: '1201', debit: cgstTotal, credit: 0 },
            { accountCode: '1202', debit: sgstTotal, credit: 0 },
            { accountCode: '1203', debit: igstTotal, credit: 0 },
            { accountCode: '2001', debit: 0, credit: totalAmount },
          ],
        },
        tx,
      );

      const created = await tx.materialPurchaseInvoice.create({
        data: {
          companyId,
          purchaseNumber,
          purchaseDate: pDate,
          projectId: site.projectId,
          siteId: site.id,
          supplierId: supplier.id,
          purchaseRoute: route,
          warehouseId: destWarehouseId,
          poId: dto.poId || null,
          invoiceNumber: dto.invoiceNumber?.trim() || null,
          invoiceAttachmentUrl: dto.invoiceAttachmentUrl?.trim() || null,
          transportCharges: transport,
          loadingUnloading: loading,
          subtotalAmount: landedAssetCost,
          discountAmount: overallDisc,
          gstAmount,
          totalAmount,
          paidAmount: paidNow,
          paymentStatus,
          paymentMode: dto.paymentMode || null,
          notes: dto.notes?.trim() || null,
          journalEntryId: jv.id,
          createdById: user.userId,
          items: {
            create: lineItems.map(({ netTaxable: _nt, ...rest }) => rest),
          },
        },
        include: { supplier: true, items: { include: { material: true } } },
      });

      if (paidNow > 0) {
        const payMode = dto.paymentMode ?? PaymentMode.BANK;
        const payNum = await this.nextSeqNumber(companyId, 'SPAY', () =>
          tx.supplierPayment.count({ where: { companyId } }),
        );
        const payJv = await this.accounting.postBalancedJournal(
          {
            companyId,
            entryDate: pDate,
            projectId: site.projectId,
            siteId: site.id,
            sourceType: 'SUPPLIER_PAYMENT',
            sourceId: payNum,
            narration: `Supplier payment ${payNum} against ${purchaseNumber}`,
            createdById: user.userId,
            lines: [
              { accountCode: '2001', debit: paidNow, credit: 0 },
              { accountCode: payMode === 'CASH' ? '1001' : '1002', debit: 0, credit: paidNow },
            ],
          },
          tx,
        );
        await tx.supplierPayment.create({
          data: {
            companyId,
            paymentNumber: payNum,
            paymentDate: pDate,
            supplierId: supplier.id,
            purchaseInvoiceId: created.id,
            projectId: site.projectId,
            siteId: site.id,
            amount: paidNow,
            paymentMode: payMode,
            referenceNo: dto.invoiceNumber || purchaseNumber,
            journalEntryId: payJv.id,
            createdById: user.userId,
          },
        });
      }

      return created;
    });
  }

  async recordSupplierPayment(
    companyId: string,
    user: AuthUser,
    dto: {
      paymentDate: string;
      supplierId: string;
      purchaseInvoiceId?: string;
      siteId: string;
      amount: number;
      paymentMode?: PaymentMode;
      referenceNo?: string;
      notes?: string;
      idempotencyKey?: string;
    },
  ) {
    if (!Number.isFinite(dto.amount) || dto.amount <= 0) {
      throw new BadRequestException('Supplier payment amount must be positive');
    }
    if (dto.idempotencyKey) {
      const dup = await this.prisma.supplierPayment.findUnique({
        where: { companyId_idempotencyKey: { companyId, idempotencyKey: dto.idempotencyKey } },
      });
      if (dup) throw new ConflictException(`Duplicate supplier payment ${dup.paymentNumber}`);
    }

    const { site } = await this.ensureSiteWithWarehouse(companyId, dto.siteId);
    const payDate = new Date(`${dto.paymentDate.slice(0, 10)}T00:00:00.000Z`);
    const mode = dto.paymentMode ?? PaymentMode.BANK;
    const amount = roundMoney(dto.amount);

    return this.prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findFirst({ where: { id: dto.supplierId, companyId } });
      if (!supplier) throw new NotFoundException('Supplier not found');

      // Check supplier's live net payable across all active bills, payments (excluding reversed JVs), and approved returns
      const [reversedJvs, supInvs, supPays, supGrns, supReturns] = await Promise.all([
        tx.journalEntry.findMany({
          where: { companyId, status: 'REVERSED' },
          select: { id: true },
        }),
        tx.materialPurchaseInvoice.findMany({
          where: { companyId, supplierId: supplier.id },
          orderBy: [{ purchaseDate: 'asc' }, { createdAt: 'asc' }],
        }),
        tx.supplierPayment.findMany({
          where: { companyId, supplierId: supplier.id },
        }),
        tx.goodsReceiptNote.findMany({
          where: { companyId, approvalStatus: 'APPROVED', po: { supplierId: supplier.id } },
        }),
        tx.materialReturn.findMany({
          where: {
            companyId,
            supplierId: supplier.id,
            returnType: MaterialReturnType.RETURN_TO_SUPPLIER,
            approvalStatus: 'APPROVED',
          },
        }),
      ]);

      const revSet = new Set(reversedJvs.map((j) => j.id));
      const activeInvs = supInvs.filter((i) => !i.journalEntryId || !revSet.has(i.journalEntryId));
      const activePays = supPays.filter((p) => !p.journalEntryId || !revSet.has(p.journalEntryId));
      const linkedPoIds = new Set(activeInvs.map((i) => i.poId).filter(Boolean) as string[]);
      const standaloneGrnTotal = supGrns
        .filter((g) => !linkedPoIds.has(g.poId))
        .reduce((s, g) => s + Number(g.totalAmount), 0);

      const totalBilled = roundMoney(
        activeInvs.reduce((s, i) => s + Number(i.totalAmount), 0) + standaloneGrnTotal,
      );
      const totalAlreadyPaid = roundMoney(activePays.reduce((s, p) => s + Number(p.amount), 0));
      const totalReturnsCredit = roundMoney(
        supReturns.reduce((s, r) => s + Number(r.totalValue), 0),
      );
      const netSupplierDue = roundMoney(totalBilled - totalAlreadyPaid - totalReturnsCredit);

      if (netSupplierDue <= 0.005) {
        throw new BadRequestException(
          `Supplier ${supplier.name} balance is already cleared (₹0.00 due)`,
        );
      }
      if (amount > netSupplierDue + 0.01) {
        throw new BadRequestException(
          `Payment of ₹${amount} exceeds supplier remaining due of ₹${netSupplierDue}`,
        );
      }

      let resolvedPurchaseInvoiceId: string | null = dto.purchaseInvoiceId || null;

      if (dto.purchaseInvoiceId) {
        const inv = activeInvs.find((i) => i.id === dto.purchaseInvoiceId);
        if (!inv) throw new NotFoundException('Purchase invoice not found');
        const nextPaid = roundMoney(Number(inv.paidAmount) + amount);
        if (nextPaid > Number(inv.totalAmount) + 0.01) {
          throw new BadRequestException('Overpayment against purchase invoice blocked');
        }
        await tx.materialPurchaseInvoice.update({
          where: { id: inv.id },
          data: {
            paidAmount: nextPaid,
            paymentStatus: nextPaid >= Number(inv.totalAmount) ? 'PAID' : 'PARTIAL',
          },
        });
      } else {
        // FIFO allocate supplier payment across open invoices (preferring invoices on this site first)
        // so both Supplier Balance AND Purchase Bills clear together across Dashboard, Site Materials, and Procurement.
        const openInvs = activeInvs
          .filter((i) => Number(i.totalAmount) - Number(i.paidAmount) > 0.005)
          .sort((a, b) => {
            const aSiteMatch = a.siteId === dto.siteId ? 0 : 1;
            const bSiteMatch = b.siteId === dto.siteId ? 0 : 1;
            if (aSiteMatch !== bSiteMatch) return aSiteMatch - bSiteMatch;
            return a.purchaseDate.getTime() - b.purchaseDate.getTime();
          });

        let rem = amount;
        const allocatedInvIds: string[] = [];
        for (const inv of openInvs) {
          if (rem <= 0.005) break;
          const invDue = roundMoney(Number(inv.totalAmount) - Number(inv.paidAmount));
          const apply = roundMoney(Math.min(rem, invDue));
          if (apply > 0) {
            const nextPaid = roundMoney(Number(inv.paidAmount) + apply);
            await tx.materialPurchaseInvoice.update({
              where: { id: inv.id },
              data: {
                paidAmount: nextPaid,
                paymentStatus: nextPaid >= Number(inv.totalAmount) - 0.005 ? 'PAID' : 'PARTIAL',
              },
            });
            rem = roundMoney(rem - apply);
            allocatedInvIds.push(inv.id);
          }
        }
        if (allocatedInvIds.length === 1) {
          resolvedPurchaseInvoiceId = allocatedInvIds[0];
        }
      }

      const payNum = await this.nextSeqNumber(companyId, 'SPAY', () =>
        tx.supplierPayment.count({ where: { companyId } }),
      );
      const jv = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: payDate,
          projectId: site.projectId,
          siteId: site.id,
          sourceType: 'SUPPLIER_PAYMENT',
          sourceId: payNum,
          narration: `Supplier payment ${payNum} to ${supplier.name}`,
          createdById: user.userId,
          lines: [
            { accountCode: '2001', debit: amount, credit: 0 },
            { accountCode: mode === 'CASH' ? '1001' : '1002', debit: 0, credit: amount },
          ],
        },
        tx,
      );

      return tx.supplierPayment.create({
        data: {
          companyId,
          paymentNumber: payNum,
          paymentDate: payDate,
          supplierId: supplier.id,
          purchaseInvoiceId: resolvedPurchaseInvoiceId,
          projectId: site.projectId,
          siteId: site.id,
          amount,
          paymentMode: mode,
          referenceNo: dto.referenceNo?.trim() || null,
          notes: dto.notes?.trim() || null,
          journalEntryId: jv.id,
          createdById: user.userId,
          idempotencyKey: dto.idempotencyKey?.trim() || null,
        },
        include: { supplier: true },
      });
    });
  }

  // 3. ENHANCED SITE GRN WITH ORDERED/RECEIVED/ACCEPTED/REJECTED/DAMAGED/SHORTAGE + APPROVAL WORKFLOW
  async createSiteGrn(
    companyId: string,
    user: AuthUser,
    dto: {
      poId: string;
      receivedDate: string;
      challanNumber?: string;
      invoiceNumber?: string;
      vehicleNumber?: string;
      photoUrls?: string[];
      remarks?: string;
      supervisorApproveNow?: boolean;
      items: Array<{
        poItemId: string;
        receivedQty: number;
        acceptedQty: number;
        rejectedQty?: number;
        damagedQty?: number;
        remarks?: string;
      }>;
    },
  ) {
    if (!dto.items?.length) throw new BadRequestException('GRN items required');
    const approveNow = dto.supervisorApproveNow !== false;
    if (
      approveNow &&
      !user.isSuperAdmin &&
      !(user.permissions || []).includes(Permission.GRN_WRITE) &&
      !(user.permissions || []).includes(Permission.SITE_MATERIALS_APPROVE)
    ) {
      throw new ForbiddenException('Missing permission to approve GRN');
    }

    return this.prisma.$transaction(async (tx) => {
      const [po, company] = await Promise.all([
        tx.purchaseOrder.findFirst({
          where: { id: dto.poId, companyId },
          include: { supplier: true, items: { include: { material: true } } },
        }),
        tx.company.findUnique({ where: { id: companyId } }),
      ]);
      if (!po || !company) throw new NotFoundException('PO not found');
      if (!['APPROVED', 'PARTIALLY_RECEIVED'].includes(po.status)) {
        throw new BadRequestException(`PO ${po.poNumber} must be APPROVED before receiving`);
      }

      const poItemMap = new Map(po.items.map((i) => [i.id, i]));
      let subtotalAmount = 0;
      let cgstAmount = 0;
      let sgstAmount = 0;
      let igstAmount = 0;
      let totalAmount = 0;
      const grnItems: any[] = [];

      for (const reqItem of dto.items) {
        const poItem = poItemMap.get(reqItem.poItemId);
        if (!poItem) throw new NotFoundException(`PO item ${reqItem.poItemId} not found`);
        const orderedQty = Number(poItem.orderedQty);
        const remaining = roundMoney(orderedQty - Number(poItem.receivedQty));
        if (reqItem.acceptedQty <= 0 || reqItem.acceptedQty > remaining + 0.001) {
          throw new BadRequestException(`Accepted qty must be between 0 and remaining ${remaining}`);
        }
        const rejectedQty = Math.max(0, reqItem.rejectedQty ?? 0);
        const damagedQty = Math.max(0, reqItem.damagedQty ?? 0);
        const receivedQty = Math.max(reqItem.receivedQty, reqItem.acceptedQty + rejectedQty + damagedQty);
        const shortageQty = Math.max(0, Math.round((remaining - receivedQty) * 1000) / 1000);

        const unitRate = Number(poItem.unitRate);
        const gst = calculateGstBreakdown(
          roundMoney(reqItem.acceptedQty * unitRate),
          Number(poItem.gstRate),
          company.stateCode,
          po.supplier.stateCode,
        );
        subtotalAmount = roundMoney(subtotalAmount + gst.taxableAmount);
        cgstAmount = roundMoney(cgstAmount + gst.cgstAmount);
        sgstAmount = roundMoney(sgstAmount + gst.sgstAmount);
        igstAmount = roundMoney(igstAmount + gst.igstAmount);
        totalAmount = roundMoney(totalAmount + gst.totalAmount);

        grnItems.push({
          poItemId: poItem.id,
          materialId: poItem.materialId,
          orderedQty,
          receivedQty,
          acceptedQty: reqItem.acceptedQty,
          rejectedQty,
          damagedQty,
          shortageQty,
          unitRate,
          gstRate: Number(poItem.gstRate),
          lineTotal: gst.totalAmount,
          remarks: reqItem.remarks?.trim() || null,
        });
      }

      const grnCount = await tx.goodsReceiptNote.count({ where: { companyId } });
      const grnNumber = `GRN-${String(grnCount + 1).padStart(5, '0')}`;
      const recDate = new Date(`${dto.receivedDate.slice(0, 10)}T00:00:00.000Z`);

      const grn = await tx.goodsReceiptNote.create({
        data: {
          companyId,
          grnNumber,
          poId: po.id,
          supplierId: po.supplierId,
          projectId: po.projectId,
          siteId: po.siteId,
          warehouseId: po.destinationWarehouseId,
          receivedDate: recDate,
          challanNumber: dto.challanNumber?.trim() || null,
          invoiceNumber: dto.invoiceNumber?.trim() || null,
          vehicleNumber: dto.vehicleNumber?.trim() || null,
          photoUrls: dto.photoUrls ?? [],
          subtotalAmount,
          cgstAmount,
          sgstAmount,
          igstAmount,
          totalAmount,
          receivedById: user.userId,
          approvalStatus: approveNow ? MaterialApprovalStatus.APPROVED : MaterialApprovalStatus.PENDING,
          approvedById: approveNow ? user.userId : null,
          approvedAt: approveNow ? new Date() : null,
          notes: dto.remarks?.trim() || null,
          items: { create: grnItems },
        },
        include: { items: { include: { material: true } }, supplier: true, po: true },
      });

      if (approveNow) {
        await this.finalizeGrnApprovalTx(tx, companyId, user.userId, grn, po);
      }

      return grn;
    });
  }

  private async finalizeGrnApprovalTx(tx: any, companyId: string, actorUserId: string, grn: any, po: any) {
    for (const item of grn.items) {
      const poItem = await tx.purchaseOrderItem.findUnique({ where: { id: item.poItemId } });
      if (poItem) {
        const newRec = Math.round((Number(poItem.receivedQty) + Number(item.acceptedQty)) * 1000) / 1000;
        await tx.purchaseOrderItem.update({ where: { id: poItem.id }, data: { receivedQty: newRec } });
      }
      await this.inventory.applyMovement(tx, {
        companyId,
        movementType: StockMovementType.RECEIPT_PO,
        warehouseId: grn.warehouseId,
        materialId: item.materialId,
        projectId: grn.projectId,
        siteId: grn.siteId,
        quantityDelta: Number(item.acceptedQty),
        unitCost: Number(item.unitRate),
        referenceType: 'GoodsReceiptNote',
        referenceId: grn.id,
        reason: `GRN ${grn.grnNumber} (${po.poNumber})`,
        createdById: actorUserId,
      });
    }
    const updatedPoItems = await tx.purchaseOrderItem.findMany({ where: { poId: po.id } });
    const allRec = updatedPoItems.every((i: any) => Number(i.receivedQty) >= Number(i.orderedQty));
    await tx.purchaseOrder.update({
      where: { id: po.id },
      data: { status: allRec ? 'RECEIVED' : 'PARTIALLY_RECEIVED' },
    });
    const jv = await this.accounting.postBalancedJournal(
      {
        companyId,
        entryDate: grn.receivedDate,
        projectId: grn.projectId,
        siteId: grn.siteId,
        sourceType: 'GRN',
        sourceId: grn.id,
        narration: `GRN ${grn.grnNumber} approved`,
        createdById: actorUserId,
        lines: [
          { accountCode: '1100', debit: Number(grn.subtotalAmount), credit: 0 },
          { accountCode: '1201', debit: Number(grn.cgstAmount), credit: 0 },
          { accountCode: '1202', debit: Number(grn.sgstAmount), credit: 0 },
          { accountCode: '1203', debit: Number(grn.igstAmount), credit: 0 },
          { accountCode: '2001', debit: 0, credit: Number(grn.totalAmount) },
        ],
      },
      tx,
    );
    await tx.goodsReceiptNote.update({ where: { id: grn.id }, data: { journalEntryId: jv.id } });
  }

  async approvePendingGrn(companyId: string, user: AuthUser, grnId: string) {
    return this.prisma.$transaction(async (tx) => {
      const grn = await tx.goodsReceiptNote.findFirst({
        where: { id: grnId, companyId },
        include: { items: true, po: true },
      });
      if (!grn) throw new NotFoundException('GRN not found');
      if (grn.approvalStatus !== MaterialApprovalStatus.PENDING) {
        throw new BadRequestException('Only PENDING GRN can be approved');
      }
      await tx.goodsReceiptNote.update({
        where: { id: grn.id },
        data: { approvalStatus: 'APPROVED', approvedById: user.userId, approvedAt: new Date() },
      });
      await this.finalizeGrnApprovalTx(tx, companyId, user.userId, grn, grn.po);
      return tx.goodsReceiptNote.findUnique({ where: { id: grn.id }, include: { items: true } });
    });
  }

  // 4. MATERIAL ISSUE TO WORK ACTIVITY (reduces store balance, NOT consumption expense)
  async recordMaterialIssue(
    companyId: string,
    user: AuthUser,
    dto: {
      issueDate: string;
      siteId: string;
      materialId: string;
      issuedQty: number;
      workActivity: string;
      floorArea?: string;
      issuedTo: string;
      receivedBy?: string;
      remarks?: string;
      approveImmediately?: boolean;
    },
  ) {
    if (dto.issuedQty <= 0) throw new BadRequestException('Issued quantity must be positive');
    const { site, warehouse } = await this.ensureSiteWithWarehouse(companyId, dto.siteId);
    const approveNow = dto.approveImmediately !== false;

    return this.prisma.$transaction(async (tx) => {
      const mat = await tx.material.findFirst({ where: { id: dto.materialId, companyId } });
      if (!mat) throw new NotFoundException('Material not found');
      const issueNumber = await this.nextSeqNumber(companyId, 'ISS', () =>
        tx.materialIssue.count({ where: { companyId } }),
      );

      let movementId: string | null = null;
      if (approveNow) {
        const mv = await this.inventory.applyMovement(tx, {
          companyId,
          movementType: StockMovementType.ISSUE_TO_WORK,
          warehouseId: warehouse.id,
          materialId: mat.id,
          projectId: site.projectId,
          siteId: site.id,
          quantityDelta: -dto.issuedQty,
          referenceType: 'MaterialIssue',
          referenceId: issueNumber,
          activityTag: dto.workActivity,
          reason: `Issued to ${dto.issuedTo} (${dto.workActivity})`,
          createdById: user.userId,
        });
        movementId = mv.movement.id;
      }

      return tx.materialIssue.create({
        data: {
          companyId,
          issueNumber,
          issueDate: new Date(`${dto.issueDate.slice(0, 10)}T00:00:00.000Z`),
          projectId: site.projectId,
          siteId: site.id,
          warehouseId: warehouse.id,
          materialId: mat.id,
          issuedQty: dto.issuedQty,
          unit: mat.uom,
          workActivity: dto.workActivity.trim(),
          floorArea: dto.floorArea?.trim() || null,
          issuedTo: dto.issuedTo.trim(),
          receivedBy: dto.receivedBy?.trim() || null,
          authorizedById: approveNow ? user.userId : null,
          approvalStatus: approveNow ? 'APPROVED' : 'PENDING',
          remarks: dto.remarks?.trim() || null,
          movementId,
          createdById: user.userId,
        },
        include: { material: true },
      });
    });
  }

  async approveMaterialIssue(companyId: string, user: AuthUser, issueId: string) {
    return this.prisma.$transaction(async (tx) => {
      const issue = await tx.materialIssue.findFirst({ where: { id: issueId, companyId } });
      if (!issue) throw new NotFoundException('Material issue not found');
      if (issue.approvalStatus !== 'PENDING') {
        throw new BadRequestException('Issue is not pending approval');
      }
      const mv = await this.inventory.applyMovement(tx, {
        companyId,
        movementType: StockMovementType.ISSUE_TO_WORK,
        warehouseId: issue.warehouseId,
        materialId: issue.materialId,
        projectId: issue.projectId,
        siteId: issue.siteId,
        quantityDelta: -Number(issue.issuedQty),
        referenceType: 'MaterialIssue',
        referenceId: issue.issueNumber,
        activityTag: issue.workActivity,
        reason: `Approved issue ${issue.issueNumber}`,
        createdById: user.userId,
      });
      return tx.materialIssue.update({
        where: { id: issue.id },
        data: {
          approvalStatus: 'APPROVED',
          authorizedById: user.userId,
          movementId: mv.movement.id,
        },
      });
    });
  }

  // 5. ACTUAL MATERIAL CONSUMPTION REGISTER (supports Direct Store OR Settle Against Issued Stock without double-deducting!)
  async recordConsumption(
    companyId: string,
    user: AuthUser,
    dto: {
      consumptionDate: string;
      siteId: string;
      materialId: string;
      issueId?: string;
      workActivity: string;
      floorArea?: string;
      consumedQty: number;
      remarks?: string;
    },
  ) {
    if (dto.consumedQty <= 0) throw new BadRequestException('Consumed quantity must be positive');
    const { site, warehouse } = await this.ensureSiteWithWarehouse(companyId, dto.siteId);
    const unitCostVal = await this.resolveValuationUnitCost(
      companyId,
      warehouse.id,
      dto.materialId,
      dto.consumedQty,
    );

    return this.prisma.$transaction(async (tx) => {
      const mat = await tx.material.findFirst({ where: { id: dto.materialId, companyId } });
      if (!mat) throw new NotFoundException('Material not found');

      const consNumber = await this.nextSeqNumber(companyId, 'CONS', () =>
        tx.materialConsumption.count({ where: { companyId } }),
      );
      const cDate = new Date(`${dto.consumptionDate.slice(0, 10)}T00:00:00.000Z`);

      let effUnitCost = unitCostVal || Number(mat.standardRate || 0);
      let movementId: string | null = null;

      if (dto.issueId) {
        const issue = await tx.materialIssue.findFirst({
          where: { id: dto.issueId, companyId, siteId: site.id },
        });
        if (!issue) throw new NotFoundException('Referenced Material Issue not found at this site');
        if (issue.approvalStatus !== 'APPROVED') {
          throw new BadRequestException('Cannot consume against an unapproved Material Issue');
        }
        // Check we don't exceed issued qty minus already consumed/wastage against this issue
        const priorCons = await tx.materialConsumption.aggregate({
          where: { companyId, issueId: issue.id, approvalStatus: 'APPROVED' },
          _sum: { consumedQty: true },
        });
        const remainingIssued = Number(issue.issuedQty) - Number(priorCons._sum.consumedQty ?? 0);
        if (dto.consumedQty > remainingIssued + 0.001) {
          throw new BadRequestException(
            `Consumed qty exceeds unaccounted issued qty (${remainingIssued} ${mat.uom})`,
          );
        }
      } else {
        // Direct consumption from store -> deducts site store balance
        const mv = await this.inventory.applyMovement(tx, {
          companyId,
          movementType: StockMovementType.CONSUMPTION,
          warehouseId: warehouse.id,
          materialId: mat.id,
          projectId: site.projectId,
          siteId: site.id,
          quantityDelta: -dto.consumedQty,
          unitCost: effUnitCost,
          referenceType: 'MaterialConsumption',
          referenceId: consNumber,
          activityTag: dto.workActivity,
          reason: `Consumed in ${dto.workActivity}`,
          createdById: user.userId,
        });
        effUnitCost = mv.unitCost;
        movementId = mv.movement.id;
      }

      const totalCost = roundMoney(dto.consumedQty * effUnitCost);
      let journalEntryId: string | null = null;
      if (totalCost > 0) {
        const jv = await this.accounting.postBalancedJournal(
          {
            companyId,
            entryDate: cDate,
            projectId: site.projectId,
            siteId: site.id,
            sourceType: 'MATERIAL_CONSUMPTION',
            sourceId: consNumber,
            narration: `Material Consumption ${consNumber} (${dto.workActivity})`,
            createdById: user.userId,
            lines: [
              { accountCode: '5002', debit: totalCost, credit: 0 },
              { accountCode: '1100', debit: 0, credit: totalCost },
            ],
          },
          tx,
        );
        journalEntryId = jv.id;
      }

      return tx.materialConsumption.create({
        data: {
          companyId,
          consumptionNumber: consNumber,
          consumptionDate: cDate,
          projectId: site.projectId,
          siteId: site.id,
          warehouseId: warehouse.id,
          materialId: mat.id,
          issueId: dto.issueId || null,
          workActivity: dto.workActivity.trim(),
          floorArea: dto.floorArea?.trim() || null,
          consumedQty: dto.consumedQty,
          unit: mat.uom,
          costPerUnit: effUnitCost,
          totalCost,
          enteredById: user.userId,
          approvedById: user.userId,
          approvalStatus: 'APPROVED',
          movementId,
          journalEntryId,
          remarks: dto.remarks?.trim() || null,
        },
        include: { material: true },
      });
    });
  }

  // 7. MATERIAL RETURNS (RETURN_TO_STORE / RETURN_TO_SUPPLIER with Approval Workflow)
  async createReturn(
    companyId: string,
    user: AuthUser,
    dto: {
      returnType: MaterialReturnType;
      returnDate: string;
      siteId: string;
      materialId: string;
      supplierId?: string;
      returnQty: number;
      unitCost?: number;
      condition?: string;
      reason: string;
      creditNoteNumber?: string;
      refundAdjustment?: string;
      returnedBy: string;
      receivedBy?: string;
      approveImmediately?: boolean;
    },
  ) {
    if (dto.returnQty <= 0) throw new BadRequestException('Return quantity must be positive');
    if (dto.returnType === MaterialReturnType.RETURN_TO_SUPPLIER && !dto.supplierId) {
      throw new BadRequestException('Supplier is required for Return to Supplier');
    }
    const { site, warehouse } = await this.ensureSiteWithWarehouse(companyId, dto.siteId);
    const canApprove =
      user.isSuperAdmin || (user.permissions || []).includes(Permission.SITE_MATERIALS_APPROVE);
    const approveNow = Boolean(dto.approveImmediately) && canApprove;
    const unitCost = await this.resolveValuationUnitCost(
      companyId,
      warehouse.id,
      dto.materialId,
      dto.returnQty,
    );

    return this.prisma.$transaction(async (tx) => {
      const mat = await tx.material.findFirst({ where: { id: dto.materialId, companyId } });
      if (!mat) throw new NotFoundException('Material not found');
      const retNumber = await this.nextSeqNumber(companyId, 'RET', () =>
        tx.materialReturn.count({ where: { companyId } }),
      );
      const rDate = new Date(`${dto.returnDate.slice(0, 10)}T00:00:00.000Z`);
      const effCost =
        dto.unitCost !== undefined && Number(dto.unitCost) > 0
          ? roundMoney(Number(dto.unitCost))
          : unitCost || Number(mat.standardRate || 0);
      const totalVal = roundMoney(dto.returnQty * effCost);

      const rec = await tx.materialReturn.create({
        data: {
          companyId,
          returnNumber: retNumber,
          returnType: dto.returnType,
          returnDate: rDate,
          projectId: site.projectId,
          siteId: site.id,
          warehouseId: warehouse.id,
          materialId: mat.id,
          supplierId: dto.supplierId || null,
          returnQty: dto.returnQty,
          unitCost: effCost,
          totalValue: totalVal,
          condition: dto.condition?.trim() || null,
          reason: dto.reason.trim(),
          creditNoteNumber: dto.creditNoteNumber?.trim() || null,
          refundAdjustment: dto.refundAdjustment?.trim() || null,
          returnedBy: dto.returnedBy.trim(),
          receivedBy: dto.receivedBy?.trim() || null,
          approvalStatus: approveNow ? 'APPROVED' : 'PENDING',
          approvedById: approveNow ? user.userId : null,
          approvedAt: approveNow ? new Date() : null,
          createdById: user.userId,
        },
        include: { material: true, supplier: true },
      });

      if (approveNow) {
        await this.applyApprovedReturnTx(tx, companyId, user.userId, rec);
      }

      return rec;
    });
  }

  private async applyApprovedReturnTx(tx: any, companyId: string, actorUserId: string, ret: any) {
    const qty = Number(ret.returnQty);
    const totalVal = Number(ret.totalValue);
    if (ret.returnType === MaterialReturnType.RETURN_TO_STORE) {
      const mv = await this.inventory.applyMovement(tx, {
        companyId,
        movementType: StockMovementType.RETURN_TO_WAREHOUSE,
        warehouseId: ret.warehouseId,
        materialId: ret.materialId,
        projectId: ret.projectId,
        siteId: ret.siteId,
        quantityDelta: qty,
        unitCost: Number(ret.unitCost),
        referenceType: 'MaterialReturn',
        referenceId: ret.returnNumber,
        reason: `Returned to store (${ret.reason})`,
        createdById: actorUserId,
      });
      await tx.materialReturn.update({ where: { id: ret.id }, data: { movementId: mv.movement.id } });
    } else {
      const existingBal = await tx.inventoryBalance.findUnique({
        where: {
          companyId_warehouseId_materialId: {
            companyId,
            warehouseId: ret.warehouseId,
            materialId: ret.materialId,
          },
        },
      });
      const stockQty = Math.max(0, Number(existingBal?.quantityOnHand ?? 0));
      const deductFromStock = Math.min(
        qty,
        Math.round((stockQty + Number.EPSILON) * 1000) / 1000,
      );

      let mvId: string | null = null;
      if (deductFromStock > 0) {
        const mv = await this.inventory.applyMovement(tx, {
          companyId,
          movementType: StockMovementType.RETURN_TO_SUPPLIER,
          warehouseId: ret.warehouseId,
          materialId: ret.materialId,
          projectId: ret.projectId,
          siteId: ret.siteId,
          quantityDelta: -deductFromStock,
          unitCost: Number(ret.unitCost),
          referenceType: 'MaterialReturn',
          referenceId: ret.returnNumber,
          reason: `Returned to supplier (${ret.reason})`,
          createdById: actorUserId,
        });
        mvId = mv.movement.id;
      } else {
        // Verify material was actually purchased for this site from this supplier before returning direct-use qty
        const [purAgg, priorRetAgg] = await Promise.all([
          tx.materialPurchaseItem.aggregate({
            where: {
              materialId: ret.materialId,
              purchaseInvoice: {
                companyId,
                siteId: ret.siteId,
                ...(ret.supplierId ? { supplierId: ret.supplierId } : {}),
              },
            },
            _sum: { quantity: true },
          }),
          tx.materialReturn.aggregate({
            where: {
              companyId,
              siteId: ret.siteId,
              materialId: ret.materialId,
              returnType: MaterialReturnType.RETURN_TO_SUPPLIER,
              approvalStatus: 'APPROVED',
              id: { not: ret.id },
              ...(ret.supplierId ? { supplierId: ret.supplierId } : {}),
            },
            _sum: { returnQty: true },
          }),
        ]);
        const purchasedTotal = Number(purAgg._sum.quantity ?? 0);
        const alreadyReturned = Number(priorRetAgg._sum.returnQty ?? 0);
        const maxReturnable = Math.round((purchasedTotal - alreadyReturned + Number.EPSILON) * 1000) / 1000;
        if (purchasedTotal > 0 && qty > maxReturnable + 0.001) {
          throw new BadRequestException(
            `Return qty (${qty}) exceeds returnable purchased qty (${Math.max(0, maxReturnable)})`,
          );
        }
      }

      let jvId: string | null = null;
      if (totalVal > 0) {
        const stockPortion =
          deductFromStock >= qty - 0.0001
            ? totalVal
            : deductFromStock > 0
              ? roundMoney((deductFromStock / qty) * totalVal)
              : 0;
        const directCostPortion = roundMoney(totalVal - stockPortion);
        const lines: Array<{ accountCode: string; debit: number; credit: number }> = [
          { accountCode: '2001', debit: totalVal, credit: 0 },
        ];
        if (stockPortion > 0) lines.push({ accountCode: '1100', debit: 0, credit: stockPortion });
        if (directCostPortion > 0) lines.push({ accountCode: '5002', debit: 0, credit: directCostPortion });

        const jv = await this.accounting.postBalancedJournal(
          {
            companyId,
            entryDate: ret.returnDate,
            projectId: ret.projectId,
            siteId: ret.siteId,
            sourceType: 'RETURN_TO_SUPPLIER',
            sourceId: ret.returnNumber,
            narration: `Supplier return ${ret.returnNumber} ${ret.creditNoteNumber || ''}`,
            createdById: actorUserId,
            lines,
          },
          tx,
        );
        jvId = jv.id;
      }
      await tx.materialReturn.update({
        where: { id: ret.id },
        data: { movementId: mvId, journalEntryId: jvId },
      });
    }
  }

  async approveReturn(companyId: string, user: AuthUser, returnId: string) {
    return this.prisma.$transaction(async (tx) => {
      const ret = await tx.materialReturn.findFirst({ where: { id: returnId, companyId } });
      if (!ret) throw new NotFoundException('Material return not found');
      if (ret.approvalStatus !== 'PENDING') throw new BadRequestException('Return already processed');
      await tx.materialReturn.update({
        where: { id: ret.id },
        data: { approvalStatus: 'APPROVED', approvedById: user.userId, approvedAt: new Date() },
      });
      await this.applyApprovedReturnTx(tx, companyId, user.userId, ret);
      return tx.materialReturn.findUnique({ where: { id: ret.id }, include: { material: true } });
    });
  }

  // 8. MATERIAL WASTAGE & DAMAGE REGISTER
  async createWastage(
    companyId: string,
    user: AuthUser,
    dto: {
      wastageDate: string;
      siteId: string;
      materialId: string;
      workActivity: string;
      wastageQty: number;
      reason: MaterialWastageReason;
      deductFromStoreStock?: boolean;
      photoUrls?: string[];
      notes?: string;
      approveImmediately?: boolean;
    },
  ) {
    if (dto.wastageQty <= 0) throw new BadRequestException('Wastage qty must be positive');
    const { site, warehouse } = await this.ensureSiteWithWarehouse(companyId, dto.siteId);
    const canApprove =
      user.isSuperAdmin || (user.permissions || []).includes(Permission.SITE_MATERIALS_APPROVE);
    const approveNow = Boolean(dto.approveImmediately) && canApprove;
    const unitCost = await this.resolveValuationUnitCost(
      companyId,
      warehouse.id,
      dto.materialId,
      dto.wastageQty,
    );

    return this.prisma.$transaction(async (tx) => {
      const mat = await tx.material.findFirst({ where: { id: dto.materialId, companyId } });
      if (!mat) throw new NotFoundException('Material not found');
      const wNumber = await this.nextSeqNumber(companyId, 'WST', () =>
        tx.materialWastage.count({ where: { companyId } }),
      );
      const effCost = unitCost || Number(mat.standardRate || 0);
      const totalCost = roundMoney(dto.wastageQty * effCost);
      const wDate = new Date(`${dto.wastageDate.slice(0, 10)}T00:00:00.000Z`);

      const rec = await tx.materialWastage.create({
        data: {
          companyId,
          wastageNumber: wNumber,
          wastageDate: wDate,
          projectId: site.projectId,
          siteId: site.id,
          warehouseId: warehouse.id,
          materialId: mat.id,
          workActivity: dto.workActivity.trim(),
          wastageQty: dto.wastageQty,
          unit: mat.uom,
          costPerUnit: effCost,
          totalWastageCost: totalCost,
          reason: dto.reason,
          deductFromStoreStock: dto.deductFromStoreStock !== false,
          photoUrls: dto.photoUrls ?? [],
          notes: dto.notes?.trim() || null,
          reportedById: user.userId,
          approvedById: approveNow ? user.userId : null,
          approvalStatus: approveNow ? 'APPROVED' : 'PENDING',
          approvedAt: approveNow ? new Date() : null,
        },
        include: { material: true },
      });

      if (approveNow) {
        await this.applyApprovedWastageTx(tx, companyId, user.userId, rec);
      }

      return rec;
    });
  }

  private async applyApprovedWastageTx(tx: any, companyId: string, actorUserId: string, w: any) {
    let mvId: string | null = null;
    if (w.deductFromStoreStock) {
      const mv = await this.inventory.applyMovement(tx, {
        companyId,
        movementType: StockMovementType.WASTAGE,
        warehouseId: w.warehouseId,
        materialId: w.materialId,
        projectId: w.projectId,
        siteId: w.siteId,
        quantityDelta: -Number(w.wastageQty),
        unitCost: Number(w.costPerUnit),
        referenceType: 'MaterialWastage',
        referenceId: w.wastageNumber,
        activityTag: w.workActivity,
        reason: `${w.reason}: ${w.notes || ''}`.trim(),
        createdById: actorUserId,
      });
      mvId = mv.movement.id;
    }
    let jvId: string | null = null;
    const totalCost = Number(w.totalWastageCost);
    if (totalCost > 0) {
      const jv = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: w.wastageDate,
          projectId: w.projectId,
          siteId: w.siteId,
          sourceType: 'MATERIAL_WASTAGE',
          sourceId: w.wastageNumber,
          narration: `Material Wastage ${w.wastageNumber} (${w.reason})`,
          createdById: actorUserId,
          lines: [
            { accountCode: '5003', debit: totalCost, credit: 0 },
            { accountCode: '1100', debit: 0, credit: totalCost },
          ],
        },
        tx,
      );
      jvId = jv.id;
    }
    await tx.materialWastage.update({
      where: { id: w.id },
      data: { movementId: mvId, journalEntryId: jvId },
    });
  }

  async approveWastage(companyId: string, user: AuthUser, wastageId: string) {
    return this.prisma.$transaction(async (tx) => {
      const w = await tx.materialWastage.findFirst({ where: { id: wastageId, companyId } });
      if (!w) throw new NotFoundException('Wastage record not found');
      if (w.approvalStatus !== 'PENDING') throw new BadRequestException('Wastage already processed');
      await tx.materialWastage.update({
        where: { id: w.id },
        data: { approvalStatus: 'APPROVED', approvedById: user.userId, approvedAt: new Date() },
      });
      await this.applyApprovedWastageTx(tx, companyId, user.userId, w);
      return tx.materialWastage.findUnique({ where: { id: w.id }, include: { material: true } });
    });
  }

  // STOCK ADJUSTMENT & SITE REORDER LEVEL CONFIG
  async createStockAdjustment(
    companyId: string,
    user: AuthUser,
    dto: {
      adjustmentDate: string;
      siteId: string;
      materialId: string;
      quantityDelta: number;
      reason: string;
      approveImmediately?: boolean;
    },
  ) {
    if (dto.quantityDelta === 0) throw new BadRequestException('Adjustment delta cannot be zero');
    const { site, warehouse } = await this.ensureSiteWithWarehouse(companyId, dto.siteId);
    const canApprove =
      user.isSuperAdmin || (user.permissions || []).includes(Permission.SITE_MATERIALS_APPROVE);
    const approveNow = Boolean(dto.approveImmediately) && canApprove;

    return this.prisma.$transaction(async (tx) => {
      const adjNo = await this.nextSeqNumber(companyId, 'ADJ', () =>
        tx.materialStockAdjustment.count({ where: { companyId } }),
      );
      let mvId: string | null = null;
      if (approveNow) {
        const mv = await this.inventory.applyMovement(tx, {
          companyId,
          movementType: StockMovementType.ADJUSTMENT,
          warehouseId: warehouse.id,
          materialId: dto.materialId,
          projectId: site.projectId,
          siteId: site.id,
          quantityDelta: dto.quantityDelta,
          referenceType: 'StockAdjustment',
          referenceId: adjNo,
          reason: dto.reason,
          createdById: user.userId,
        });
        mvId = mv.movement.id;
      }
      return tx.materialStockAdjustment.create({
        data: {
          companyId,
          adjustmentNumber: adjNo,
          adjustmentDate: new Date(`${dto.adjustmentDate.slice(0, 10)}T00:00:00.000Z`),
          projectId: site.projectId,
          siteId: site.id,
          warehouseId: warehouse.id,
          materialId: dto.materialId,
          quantityDelta: dto.quantityDelta,
          reason: dto.reason.trim(),
          approvalStatus: approveNow ? 'APPROVED' : 'PENDING',
          approvedById: approveNow ? user.userId : null,
          approvedAt: approveNow ? new Date() : null,
          movementId: mvId,
          createdById: user.userId,
        },
        include: { material: true },
      });
    });
  }

  async approveStockAdjustment(companyId: string, user: AuthUser, adjustmentId: string) {
    return this.prisma.$transaction(async (tx) => {
      const adj = await tx.materialStockAdjustment.findFirst({ where: { id: adjustmentId, companyId } });
      if (!adj) throw new NotFoundException('Adjustment not found');
      if (adj.approvalStatus !== 'PENDING') throw new BadRequestException('Already processed');
      const mv = await this.inventory.applyMovement(tx, {
        companyId,
        movementType: StockMovementType.ADJUSTMENT,
        warehouseId: adj.warehouseId,
        materialId: adj.materialId,
        projectId: adj.projectId,
        siteId: adj.siteId,
        quantityDelta: Number(adj.quantityDelta),
        referenceType: 'StockAdjustment',
        referenceId: adj.adjustmentNumber,
        reason: adj.reason,
        createdById: user.userId,
      });
      return tx.materialStockAdjustment.update({
        where: { id: adj.id },
        data: {
          approvalStatus: 'APPROVED',
          approvedById: user.userId,
          approvedAt: new Date(),
          movementId: mv.movement.id,
        },
      });
    });
  }

  async upsertSiteMaterialConfig(
    companyId: string,
    dto: { siteId: string; materialId: string; reorderLevel: number; budgetAmount?: number },
  ) {
    await this.ensureSiteWithWarehouse(companyId, dto.siteId);
    return this.prisma.siteMaterialConfig.upsert({
      where: {
        companyId_siteId_materialId: {
          companyId,
          siteId: dto.siteId,
          materialId: dto.materialId,
        },
      },
      update: {
        reorderLevel: Math.max(0, dto.reorderLevel),
        ...(dto.budgetAmount !== undefined ? { budgetAmount: Math.max(0, dto.budgetAmount) } : {}),
      },
      create: {
        companyId,
        siteId: dto.siteId,
        materialId: dto.materialId,
        reorderLevel: Math.max(0, dto.reorderLevel),
        budgetAmount: Math.max(0, dto.budgetAmount ?? 0),
      },
    });
  }

  // 13. ALL 12 SITE-WISE REPORTS
  async getSiteReport(
    companyId: string,
    siteId: string,
    reportType: SiteMaterialReportType,
    filters?: {
      fromDate?: string;
      toDate?: string;
      category?: string;
      supplierId?: string;
      search?: string;
    },
  ) {
    const dash = await this.getSiteDashboard(companyId, siteId, filters);

    let title = '';
    let columns: string[] = [];
    let rows: any[][] = [];

    switch (reportType) {
      case 'PURCHASE':
        title = '1. Material Purchase Report';
        columns = ['Purchase #', 'Date', 'Supplier', 'Invoice #', 'Status', 'Total (INR)'];
        rows = dash.purchaseInvoices.map((p: any) => [
          p.purchaseNumber,
          p.purchaseDate.toISOString().slice(0, 10),
          p.supplier.name,
          p.invoiceNumber || '-',
          p.paymentStatus,
          Number(p.totalAmount),
        ]);
        break;
      case 'RECEIVING':
        title = '2. Material Receiving (GRN) Report';
        columns = ['GRN #', 'Date', 'PO #', 'Supplier', 'Approval', 'Amount (INR)'];
        rows = dash.grns.map((g: any) => [
          g.grnNumber,
          g.receivedDate.toISOString().slice(0, 10),
          g.po?.poNumber || '-',
          g.supplier?.name || '-',
          g.approvalStatus,
          Number(g.totalAmount),
        ]);
        break;
      case 'ISSUE':
        title = '3. Material Issue Report';
        columns = ['Issue #', 'Date', 'Material', 'Qty', 'Unit', 'Activity / Area', 'Issued To', 'Status'];
        rows = dash.issues.map((i: any) => [
          i.issueNumber,
          i.issueDate.toISOString().slice(0, 10),
          i.material.name,
          Number(i.issuedQty),
          i.unit,
          `${i.workActivity} ${i.floorArea || ''}`.trim(),
          i.issuedTo,
          i.approvalStatus,
        ]);
        break;
      case 'CONSUMPTION':
        title = '4. Actual Material Consumption Report';
        columns = ['Cons #', 'Date', 'Material', 'Activity / Area', 'Qty', 'Unit Cost', 'Total Cost (INR)'];
        rows = dash.consumptions.map((c: any) => [
          c.consumptionNumber,
          c.consumptionDate.toISOString().slice(0, 10),
          c.material.name,
          `${c.workActivity} ${c.floorArea || ''}`.trim(),
          Number(c.consumedQty),
          Number(c.costPerUnit),
          Number(c.totalCost),
        ]);
        break;
      case 'AVAILABLE_STOCK':
        title = '5. Available Stock Report';
        columns = ['Material', 'Unit', 'Site Store', 'Central Stock', 'Issued Unaccounted', 'Stock Value (INR)'];
        rows = dash.materialTable.map((r: any) => [
          r.name,
          r.unit,
          r.availableQty,
          r.centralQty,
          r.unaccountedIssuedQty,
          r.stockValue,
        ]);
        break;
      case 'RETURN':
        title = '6. Material Return Report';
        columns = ['Return #', 'Date', 'Type', 'Material', 'Qty', 'Reason', 'Status'];
        rows = dash.returns.map((r: any) => [
          r.returnNumber,
          r.returnDate.toISOString().slice(0, 10),
          r.returnType,
          r.material.name,
          Number(r.returnQty),
          r.reason,
          r.approvalStatus,
        ]);
        break;
      case 'WASTAGE':
        title = '7. Wastage and Damage Report';
        columns = ['Wastage #', 'Date', 'Material', 'Activity', 'Reason', 'Qty', 'Cost (INR)', 'Status'];
        rows = dash.wastages.map((w: any) => [
          w.wastageNumber,
          w.wastageDate.toISOString().slice(0, 10),
          w.material.name,
          w.workActivity,
          w.reason,
          Number(w.wastageQty),
          Number(w.totalWastageCost),
          w.approvalStatus,
        ]);
        break;
      case 'SUPPLIER_PURCHASE':
        title = '8. Supplier Purchase & Payment Report';
        columns = ['Payment # / Inv #', 'Date', 'Supplier', 'Method', 'Amount (INR)'];
        rows = dash.supplierPayments.map((sp: any) => [
          sp.paymentNumber,
          sp.paymentDate.toISOString().slice(0, 10),
          sp.supplier.name,
          sp.paymentMode,
          Number(sp.amount),
        ]);
        break;
      case 'MATERIAL_COST':
        title = '9. Material Cost Summary Report';
        columns = ['Material', 'Unit', 'Purchased Val', 'Consumed Val', 'Wastage Val', 'Stock Val'];
        rows = dash.materialTable.map((r: any) => [
          r.name,
          r.unit,
          r.totalPurchaseValue,
          r.consumptionValue,
          r.wastageValue,
          r.stockValue,
        ]);
        break;
      case 'STOCK_VALUATION':
        title = `10. Stock Valuation Report (${dash.summary.valuationMethod})`;
        columns = ['Material', 'Category', 'Available Qty', 'Unit Rate', 'Stock Valuation (INR)'];
        rows = dash.materialTable.map((r: any) => [
          r.name,
          r.category,
          r.availableQty,
          r.purchaseRate,
          r.stockValue,
        ]);
        break;
      case 'BUDGET_VS_ACTUAL':
        title = '11. Material Budget vs Actual Cost Report';
        columns = ['Material', 'Budget (INR)', 'Actual (Consumed + Wastage)', 'Variance (INR)'];
        rows = dash.materialTable.map((r: any) => [
          r.name,
          r.budgetAmount,
          roundMoney(r.consumptionValue + r.wastageValue),
          roundMoney(r.budgetAmount - (r.consumptionValue + r.wastageValue)),
        ]);
        break;
      case 'MOVEMENT_LEDGER':
      default:
        title = '12. Material Movement Ledger';
        columns = ['Ref #', 'Date', 'Event', 'Material', 'Qty', 'Source -> Destination', 'Status'];
        rows = dash.movementHistory.map((m: any) => [
          m.refNumber,
          m.date,
          m.eventType,
          m.materialName,
          m.quantity,
          `${m.source} -> ${m.destination}`,
          m.status,
        ]);
        break;
    }

    return {
      reportType,
      title,
      site: dash.site,
      summary: dash.summary,
      columns,
      rows,
    };
  }

  async getSupplierBalancesReport(
    companyId: string,
    filters?: {
      supplierId?: string;
      siteId?: string;
      materialId?: string;
      fromDate?: string;
      toDate?: string;
      search?: string;
    },
  ) {
    const fromDt = filters?.fromDate ? new Date(`${filters.fromDate.slice(0, 10)}T00:00:00.000Z`) : undefined;
    const toDt = filters?.toDate ? new Date(`${filters.toDate.slice(0, 10)}T23:59:59.999Z`) : undefined;

    const [reversedJvs, suppliers, purchaseInvoices, grns, supplierPayments, returns, sites, materials] =
      await Promise.all([
        this.prisma.journalEntry.findMany({
          where: { companyId, status: 'REVERSED' },
          select: { id: true },
        }),
        this.prisma.supplier.findMany({
          where: {
            companyId,
            ...(filters?.supplierId ? { id: filters.supplierId } : {}),
          },
          orderBy: { name: 'asc' },
        }),
        this.prisma.materialPurchaseInvoice.findMany({
          where: {
            companyId,
            ...(filters?.supplierId ? { supplierId: filters.supplierId } : {}),
            ...(filters?.siteId ? { siteId: filters.siteId } : {}),
            ...(fromDt || toDt
              ? {
                  purchaseDate: {
                    ...(fromDt ? { gte: fromDt } : {}),
                    ...(toDt ? { lte: toDt } : {}),
                  },
                }
              : {}),
          },
          include: {
            supplier: true,
            project: { select: { id: true, code: true, name: true } },
            site: { select: { id: true, code: true, name: true } },
            items: { include: { material: true } },
            payments: true,
          },
          orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }],
        }),
        this.prisma.goodsReceiptNote.findMany({
          where: {
            companyId,
            approvalStatus: 'APPROVED',
            ...(filters?.siteId ? { siteId: filters.siteId } : {}),
            ...(fromDt || toDt
              ? {
                  receivedDate: {
                    ...(fromDt ? { gte: fromDt } : {}),
                    ...(toDt ? { lte: toDt } : {}),
                  },
                }
              : {}),
          },
          include: {
            po: { include: { supplier: true } },
            project: { select: { id: true, code: true, name: true } },
            site: { select: { id: true, code: true, name: true } },
            items: { include: { material: true } },
          },
          orderBy: { receivedDate: 'desc' },
        }),
        this.prisma.supplierPayment.findMany({
          where: {
            companyId,
            ...(filters?.supplierId ? { supplierId: filters.supplierId } : {}),
            ...(filters?.siteId ? { siteId: filters.siteId } : {}),
            ...(fromDt || toDt
              ? {
                  paymentDate: {
                    ...(fromDt ? { gte: fromDt } : {}),
                    ...(toDt ? { lte: toDt } : {}),
                  },
                }
              : {}),
          },
          include: { supplier: true },
          orderBy: { paymentDate: 'desc' },
        }),
        this.prisma.materialReturn.findMany({
          where: {
            companyId,
            returnType: MaterialReturnType.RETURN_TO_SUPPLIER,
            approvalStatus: 'APPROVED',
            ...(filters?.supplierId ? { supplierId: filters.supplierId } : {}),
            ...(filters?.siteId ? { siteId: filters.siteId } : {}),
          },
          include: {
            supplier: true,
            material: true,
            site: { select: { id: true, code: true, name: true } },
            project: { select: { id: true, code: true, name: true } },
          },
        }),
        this.prisma.site.findMany({
          where: { companyId, isActive: true },
          select: { id: true, code: true, name: true, project: { select: { code: true, name: true } } },
          orderBy: { name: 'asc' },
        }),
        this.prisma.material.findMany({
          where: { companyId, isActive: true },
          select: { id: true, sku: true, name: true, uom: true },
          orderBy: { name: 'asc' },
        }),
      ]);

    const reversedJvIds = new Set(reversedJvs.map((j) => j.id));
    const activePurchaseInvoices = purchaseInvoices.filter(
      (p) => !p.journalEntryId || !reversedJvIds.has(p.journalEntryId),
    );
    const activeSupplierPayments = supplierPayments.filter(
      (p) => !p.journalEntryId || !reversedJvIds.has(p.journalEntryId),
    );

    const linkedPoIds = new Set(activePurchaseInvoices.map((p) => p.poId).filter(Boolean) as string[]);
    const standaloneGrns = grns.filter((g) => {
      if (linkedPoIds.has(g.poId)) return false;
      if (filters?.supplierId && g.po.supplierId !== filters.supplierId) return false;
      return true;
    });

    const searchQ = (filters?.search || '').trim().toLowerCase();

    // Build unified invoice/bill rows
    const rawDocs = [
      ...activePurchaseInvoices.map((inv) => ({
        id: inv.id,
        docType: 'PURCHASE_INVOICE' as const,
        docNumber: inv.purchaseNumber,
        invoiceNumber: inv.invoiceNumber,
        date: inv.purchaseDate.toISOString().slice(0, 10),
        supplierId: inv.supplierId,
        supplierCode: inv.supplier.code,
        supplierName: inv.supplier.name,
        projectId: inv.projectId,
        projectCode: inv.project.code,
        projectName: inv.project.name,
        siteId: inv.siteId,
        siteCode: inv.site.code,
        siteName: inv.site.name,
        billedAmount: Number(inv.totalAmount),
        paidAmount: Number(inv.paidAmount),
        balanceAmount: Math.max(0, roundMoney(Number(inv.totalAmount) - Number(inv.paidAmount))),
        paymentStatus: inv.paymentStatus,
        items: inv.items
          .filter((it) => !filters?.materialId || it.materialId === filters.materialId)
          .map((it) => ({
            materialId: it.materialId,
            materialSku: it.material.sku,
            materialName: it.material.name,
            brand: it.brand,
            quantity: Number(it.quantity),
            uom: it.unit,
            rate: Number(it.purchaseRate),
            gstAmount: Number(it.gstAmount),
            lineTotal: Number(it.lineTotal),
          })),
      })),
      ...standaloneGrns.map((g) => ({
        id: g.id,
        docType: 'GRN' as const,
        docNumber: g.grnNumber,
        invoiceNumber: g.invoiceNumber || g.challanNumber,
        date: g.receivedDate.toISOString().slice(0, 10),
        supplierId: g.po.supplierId,
        supplierCode: g.po.supplier.code,
        supplierName: g.po.supplier.name,
        projectId: g.projectId,
        projectCode: g.project.code,
        projectName: g.project.name,
        siteId: g.siteId || 'CENTRAL',
        siteCode: g.site?.code || 'WH',
        siteName: g.site?.name || 'Central Warehouse',
        billedAmount: Number(g.totalAmount),
        paidAmount: 0,
        balanceAmount: Number(g.totalAmount),
        paymentStatus: 'UNPAID',
        items: g.items
          .filter((it) => !filters?.materialId || it.materialId === filters.materialId)
          .map((it) => ({
            materialId: it.materialId,
            materialSku: it.material.sku,
            materialName: it.material.name,
            brand: null,
            quantity: Number(it.acceptedQty),
            uom: it.material.uom,
            rate: Number(it.unitRate),
            gstAmount: Number((it as any).gstAmount ?? 0),
            lineTotal: Number(it.lineTotal),
          })),
      })),
    ].filter((doc) => {
      if (filters?.materialId && doc.items.length === 0) return false;
      if (!searchQ) return true;
      return (
        doc.supplierName.toLowerCase().includes(searchQ) ||
        doc.supplierCode.toLowerCase().includes(searchQ) ||
        doc.siteName.toLowerCase().includes(searchQ) ||
        doc.projectName.toLowerCase().includes(searchQ) ||
        doc.docNumber.toLowerCase().includes(searchQ) ||
        (doc.invoiceNumber || '').toLowerCase().includes(searchQ) ||
        doc.items.some((it) => it.materialName.toLowerCase().includes(searchQ))
      );
    });

    // Aggregate per supplier (with per-site and per-material+site breakdown)
    const supplierRows = suppliers
      .map((sup) => {
        const sDocs = rawDocs.filter((d) => d.supplierId === sup.id);
        const sPayments = activeSupplierPayments.filter((p) => p.supplierId === sup.id);
        const sReturns = returns.filter((r) => r.supplierId === sup.id);

        if (
          (filters?.siteId || filters?.materialId || searchQ) &&
          sDocs.length === 0 &&
          sReturns.length === 0
        ) {
          return null;
        }

        const totalPurchased = roundMoney(sDocs.reduce((s, d) => s + d.billedAmount, 0));
        const totalPaid = filters?.materialId
          ? roundMoney(sDocs.reduce((s, d) => s + d.paidAmount, 0))
          : roundMoney(sPayments.reduce((s, p) => s + Number(p.amount), 0));
        const totalReturns = roundMoney(sReturns.reduce((s, r) => s + Number(r.totalValue), 0));
        const balancePayable = roundMoney(totalPurchased - totalPaid - totalReturns);

        // Apply any unlinked supplier payments or approved returns onto open invoice rows
        // so individual bills stay 100% consistent with net supplier Udhar balance.
        if (!filters?.materialId) {
          const sumInvPaid = roundMoney(sDocs.reduce((s, d) => s + d.paidAmount, 0));
          let extraCredit = Math.max(0, roundMoney(totalPaid + totalReturns - sumInvPaid));
          for (const d of sDocs) {
            if (extraCredit <= 0.005) break;
            if (d.balanceAmount > 0.005) {
              const apply = roundMoney(Math.min(extraCredit, d.balanceAmount));
              d.paidAmount = roundMoney(d.paidAmount + apply);
              d.balanceAmount = Math.max(0, roundMoney(d.billedAmount - d.paidAmount));
              d.paymentStatus =
                d.balanceAmount <= 0.005 ? 'PAID' : d.paidAmount > 0 ? 'PARTIAL' : 'UNPAID';
              extraCredit = roundMoney(extraCredit - apply);
            }
          }
        }

        // Site breakdown
        const siteAgg = new Map<
          string,
          {
            siteId: string;
            siteCode: string;
            siteName: string;
            projectName: string;
            billed: number;
            paid: number;
            returns: number;
            balance: number;
          }
        >();
        for (const d of sDocs) {
          const cur = siteAgg.get(d.siteId) || {
            siteId: d.siteId,
            siteCode: d.siteCode,
            siteName: d.siteName,
            projectName: d.projectName,
            billed: 0,
            paid: 0,
            returns: 0,
            balance: 0,
          };
          cur.billed = roundMoney(cur.billed + d.billedAmount);
          if (filters?.materialId) cur.paid = roundMoney(cur.paid + d.paidAmount);
          siteAgg.set(d.siteId, cur);
        }
        if (!filters?.materialId) {
          for (const p of sPayments) {
            if (!p.siteId) continue;
            const existing = siteAgg.get(p.siteId);
            if (existing) existing.paid = roundMoney(existing.paid + Number(p.amount));
          }
        }
        for (const r of sReturns) {
          const cur = siteAgg.get(r.siteId);
          if (cur) cur.returns = roundMoney(cur.returns + Number(r.totalValue));
        }
        for (const cur of siteAgg.values()) {
          cur.balance = roundMoney(cur.billed - cur.paid - cur.returns);
        }

        // Material + Site breakdown
        const matSiteAgg = new Map<
          string,
          {
            materialId: string;
            materialSku: string;
            materialName: string;
            uom: string;
            siteId: string;
            siteCode: string;
            siteName: string;
            projectName: string;
            quantity: number;
            totalValue: number;
            avgRate: number;
            lastDate: string;
          }
        >();
        for (const d of sDocs) {
          for (const it of d.items) {
            const key = `${it.materialId}::${d.siteId}`;
            const cur = matSiteAgg.get(key) || {
              materialId: it.materialId,
              materialSku: it.materialSku,
              materialName: it.materialName,
              uom: it.uom,
              siteId: d.siteId,
              siteCode: d.siteCode,
              siteName: d.siteName,
              projectName: d.projectName,
              quantity: 0,
              totalValue: 0,
              avgRate: 0,
              lastDate: d.date,
            };
            cur.quantity = Number((cur.quantity + it.quantity).toFixed(3));
            cur.totalValue = roundMoney(cur.totalValue + it.lineTotal);
            cur.avgRate = cur.quantity > 0 ? roundMoney(cur.totalValue / cur.quantity) : it.rate;
            if (d.date > cur.lastDate) cur.lastDate = d.date;
            matSiteAgg.set(key, cur);
          }
        }

        return {
          supplierId: sup.id,
          supplierCode: sup.code,
          supplierName: sup.name,
          phone: sup.phone,
          gstin: sup.gstin,
          totalPurchased,
          totalPaid,
          totalReturns,
          balancePayable,
          invoiceCount: sDocs.length,
          sites: Array.from(siteAgg.values()),
          materials: Array.from(matSiteAgg.values()),
          invoices: sDocs,
          returnsList: sReturns.map((r) => ({
            id: r.id,
            returnNumber: r.returnNumber,
            date: r.returnDate.toISOString().slice(0, 10),
            siteId: r.siteId,
            siteCode: r.site.code,
            siteName: r.site.name,
            materialId: r.materialId,
            materialName: r.material.name,
            uom: r.material.uom,
            returnQty: Number(r.returnQty),
            unitCost: Number(r.unitCost),
            totalValue: Number(r.totalValue),
            reason: r.reason,
          })),
        };
      })
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    const summary = {
      supplierCount: supplierRows.length,
      invoiceCount: rawDocs.length,
      totalPurchased: roundMoney(supplierRows.reduce((s, r) => s + r.totalPurchased, 0)),
      totalPaid: roundMoney(supplierRows.reduce((s, r) => s + r.totalPaid, 0)),
      totalReturns: roundMoney(supplierRows.reduce((s, r) => s + r.totalReturns, 0)),
      totalBalancePayable: roundMoney(supplierRows.reduce((s, r) => s + r.balancePayable, 0)),
    };

    return {
      summary,
      sites,
      materials,
      suppliers: supplierRows,
      invoices: rawDocs,
    };
  }
}
