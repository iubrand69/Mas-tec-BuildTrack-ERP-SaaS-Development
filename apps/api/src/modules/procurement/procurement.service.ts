import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  PurchaseDestinationType,
  PurchaseOrderStatus,
  PurchaseRequisitionStatus,
  StockMovementType,
} from '@prisma/client';
import { calculateGstBreakdown, roundMoney } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { InventoryService } from '../inventory/inventory.service';
import { AccountingService } from '../accounting/accounting.service';

@Injectable()
export class ProcurementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly inventory: InventoryService,
    private readonly accounting: AccountingService,
  ) {}

  // --- Suppliers ---
  async listSuppliers(companyId: string) {
    return this.prisma.supplier.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createSupplier(
    companyId: string,
    actorUserId: string,
    dto: {
      code: string;
      name: string;
      gstin?: string;
      pan?: string;
      stateCode?: string;
      address?: string;
      contactPerson?: string;
      phone?: string;
      email?: string;
      paymentTermsDays?: number;
      bankDetails?: string;
    },
  ) {
    const cleanCode = dto.code.trim().toUpperCase();
    const exists = await this.prisma.supplier.findUnique({
      where: { companyId_code: { companyId, code: cleanCode } },
    });
    if (exists) {
      throw new ConflictException(`Supplier code ${cleanCode} already exists`);
    }
    const supplier = await this.prisma.supplier.create({
      data: {
        companyId,
        code: cleanCode,
        name: dto.name.trim(),
        gstin: dto.gstin?.trim().toUpperCase() || null,
        pan: dto.pan?.trim().toUpperCase() || null,
        stateCode: dto.stateCode?.trim() || '27',
        address: dto.address?.trim() || null,
        contactPerson: dto.contactPerson?.trim() || null,
        phone: dto.phone?.trim() || null,
        email: dto.email?.trim() || null,
        paymentTermsDays: dto.paymentTermsDays ?? 30,
        bankDetails: dto.bankDetails?.trim() || null,
      },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Supplier',
      entityId: supplier.id,
      action: 'CREATED',
      afterData: supplier,
    });
    return supplier;
  }

  // --- Materials ---
  async listMaterials(companyId: string) {
    return this.prisma.material.findMany({
      where: { companyId },
      orderBy: { name: 'asc' },
    });
  }

  async createMaterial(
    companyId: string,
    actorUserId: string,
    dto: {
      sku: string;
      name: string;
      category: string;
      uom: string;
      hsnCode?: string;
      gstRate?: number;
      reorderLevel?: number;
      standardRate?: number;
    },
  ) {
    const cleanSku = dto.sku.trim().toUpperCase();
    const exists = await this.prisma.material.findUnique({
      where: { companyId_sku: { companyId, sku: cleanSku } },
    });
    if (exists) {
      throw new ConflictException(`Material SKU ${cleanSku} already exists`);
    }
    const material = await this.prisma.material.create({
      data: {
        companyId,
        sku: cleanSku,
        name: dto.name.trim(),
        category: dto.category.trim().toUpperCase(),
        uom: dto.uom.trim().toUpperCase(),
        hsnCode: dto.hsnCode?.trim() || null,
        gstRate: dto.gstRate ?? 18,
        reorderLevel: dto.reorderLevel ?? 0,
        standardRate: dto.standardRate ?? 0,
      },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Material',
      entityId: material.id,
      action: 'CREATED',
      afterData: material,
    });
    return material;
  }

  async updateMaterial(
    companyId: string,
    actorUserId: string,
    materialId: string,
    dto: Partial<{
      name: string;
      category: string;
      uom: string;
      hsnCode: string;
      gstRate: number;
      reorderLevel: number;
      standardRate: number;
    }>,
  ) {
    const existing = await this.prisma.material.findFirst({
      where: { id: materialId, companyId },
    });
    if (!existing) {
      throw new NotFoundException('Material not found in company');
    }
    const updated = await this.prisma.material.update({
      where: { id: existing.id },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.category ? { category: dto.category.trim().toUpperCase() } : {}),
        ...(dto.uom ? { uom: dto.uom.trim().toUpperCase() } : {}),
        ...(dto.hsnCode !== undefined ? { hsnCode: dto.hsnCode?.trim() || null } : {}),
        ...(dto.gstRate !== undefined ? { gstRate: dto.gstRate } : {}),
        ...(dto.reorderLevel !== undefined ? { reorderLevel: dto.reorderLevel } : {}),
        ...(dto.standardRate !== undefined ? { standardRate: dto.standardRate } : {}),
      },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Material',
      entityId: existing.id,
      action: 'UPDATED',
      beforeData: existing,
      afterData: updated,
    });
    return updated;
  }

  // --- Purchase Requisitions ---
  async listRequisitions(companyId: string) {
    return this.prisma.purchaseRequisition.findMany({
      where: { companyId },
      include: {
        project: {
          select: {
            id: true,
            code: true,
            name: true,
            clientName: true,
            customer: { select: { id: true, code: true, name: true } },
          },
        },
        site: { select: { id: true, code: true, name: true } },
        items: { include: { material: true } },
        quotations: {
          include: {
            supplier: { select: { id: true, code: true, name: true, stateCode: true } },
            items: { include: { material: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRequisition(
    companyId: string,
    actorUserId: string,
    dto: {
      projectId: string;
      siteId: string;
      customerId?: string;
      requiredDate: string;
      notes?: string;
      items: Array<{ materialId: string; quantity: number; estimatedRate?: number; remarks?: string }>;
    },
  ) {
    if (!dto.items?.length) {
      throw new BadRequestException('Purchase requisition must have at least one item');
    }
    const site = await this.prisma.site.findFirst({
      where: { id: dto.siteId, projectId: dto.projectId, companyId },
    });
    if (!site) {
      throw new NotFoundException('Site not found for project in company');
    }
    let customerNotePrefix = '';
    if (dto.customerId) {
      const cust = await this.prisma.customer.findFirst({
        where: { id: dto.customerId, companyId },
        select: { id: true, name: true },
      });
      if (cust) {
        customerNotePrefix = `Customer: ${cust.name}`;
      }
    }
    const matIds = dto.items.map((i) => i.materialId);
    const mats = await this.prisma.material.findMany({
      where: { companyId, id: { in: matIds } },
    });
    if (mats.length !== new Set(matIds).size) {
      throw new NotFoundException('One or more materials not found in company');
    }

    const count = await this.prisma.purchaseRequisition.count({ where: { companyId } });
    const prNumber = `PR-${String(count + 1).padStart(5, '0')}`;
    const rawNotes = dto.notes?.trim() || '';
    const mergedNotes = customerNotePrefix
      ? rawNotes && !rawNotes.includes(customerNotePrefix)
        ? `${customerNotePrefix} • ${rawNotes}`
        : rawNotes || customerNotePrefix
      : rawNotes || null;

    const pr = await this.prisma.purchaseRequisition.create({
      data: {
        companyId,
        prNumber,
        projectId: dto.projectId,
        siteId: dto.siteId,
        requestedById: actorUserId,
        requiredDate: new Date(`${dto.requiredDate.slice(0, 10)}T00:00:00.000Z`),
        status: PurchaseRequisitionStatus.SUBMITTED,
        notes: mergedNotes,
        items: {
          create: dto.items.map((i) => ({
            materialId: i.materialId,
            quantity: i.quantity,
            estimatedRate: i.estimatedRate ?? 0,
            remarks: i.remarks?.trim() || null,
          })),
        },
      },
      include: {
        project: {
          select: {
            id: true,
            code: true,
            name: true,
            clientName: true,
            customer: { select: { id: true, code: true, name: true } },
          },
        },
        site: { select: { id: true, code: true, name: true } },
        items: { include: { material: true } },
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'PurchaseRequisition',
      entityId: pr.id,
      action: 'CREATED',
      afterData: pr,
    });

    return pr;
  }

  async decideRequisition(
    companyId: string,
    actorUserId: string,
    prId: string,
    decision: 'APPROVED' | 'REJECTED',
  ) {
    const pr = await this.prisma.purchaseRequisition.findFirst({
      where: { id: prId, companyId },
    });
    if (!pr) {
      throw new NotFoundException('Purchase requisition not found');
    }
    if (pr.status !== 'DRAFT' && pr.status !== 'SUBMITTED') {
      throw new BadRequestException(`Cannot change PR from status ${pr.status}`);
    }
    const updated = await this.prisma.purchaseRequisition.update({
      where: { id: pr.id },
      data: {
        status: decision,
        approvedById: actorUserId,
        approvedAt: new Date(),
      },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'PurchaseRequisition',
      entityId: pr.id,
      action: decision,
      beforeData: { status: pr.status },
      afterData: { status: updated.status },
    });
    return updated;
  }

  // --- Supplier Quotations ---
  async createQuotation(
    companyId: string,
    actorUserId: string,
    dto: {
      prId: string;
      supplierId: string;
      quoteDate: string;
      validUntil?: string;
      freightAmount?: number;
      notes?: string;
      items: Array<{
        materialId: string;
        quantity: number;
        unitRate: number;
        gstRate?: number;
        deliveryDays?: number;
      }>;
    },
  ) {
    const [pr, supplier, company] = await Promise.all([
      this.prisma.purchaseRequisition.findFirst({ where: { id: dto.prId, companyId } }),
      this.prisma.supplier.findFirst({ where: { id: dto.supplierId, companyId } }),
      this.prisma.company.findUnique({ where: { id: companyId } }),
    ]);
    if (!pr || !supplier || !company) {
      throw new NotFoundException('PR or Supplier not found in company');
    }

    const qCount = await this.prisma.supplierQuotation.count({ where: { companyId } });
    const quoteNumber = `RFQ-${String(qCount + 1).padStart(5, '0')}`;

    const quotation = await this.prisma.supplierQuotation.create({
      data: {
        companyId,
        prId: pr.id,
        supplierId: supplier.id,
        quoteNumber,
        quoteDate: new Date(`${dto.quoteDate.slice(0, 10)}T00:00:00.000Z`),
        validUntil: dto.validUntil
          ? new Date(`${dto.validUntil.slice(0, 10)}T00:00:00.000Z`)
          : null,
        freightAmount: dto.freightAmount ?? 0,
        notes: dto.notes?.trim() || null,
        items: {
          create: dto.items.map((item) => {
            const taxable = roundMoney(item.quantity * item.unitRate);
            const gst = calculateGstBreakdown(
              taxable,
              item.gstRate ?? 18,
              company.stateCode,
              supplier.stateCode,
            );
            return {
              materialId: item.materialId,
              quantity: item.quantity,
              unitRate: item.unitRate,
              gstRate: item.gstRate ?? 18,
              taxAmount: gst.totalTax,
              totalAmount: gst.totalAmount,
              deliveryDays: item.deliveryDays ?? 7,
            };
          }),
        },
      },
      include: {
        supplier: true,
        items: { include: { material: true } },
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'SupplierQuotation',
      entityId: quotation.id,
      action: 'CREATED',
      afterData: quotation,
    });
    return quotation;
  }

  async selectQuotation(companyId: string, actorUserId: string, quotationId: string) {
    const quote = await this.prisma.supplierQuotation.findFirst({
      where: { id: quotationId, companyId },
    });
    if (!quote) {
      throw new NotFoundException('Quotation not found');
    }
    await this.prisma.$transaction([
      this.prisma.supplierQuotation.updateMany({
        where: { companyId, prId: quote.prId, id: { not: quote.id } },
        data: { status: 'REJECTED' },
      }),
      this.prisma.supplierQuotation.update({
        where: { id: quote.id },
        data: { status: 'SELECTED' },
      }),
    ]);
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'SupplierQuotation',
      entityId: quote.id,
      action: 'SELECTED',
    });
    return this.prisma.supplierQuotation.findUnique({
      where: { id: quote.id },
      include: { supplier: true, items: { include: { material: true } } },
    });
  }

  // --- Purchase Orders (Central Warehouse & Direct-to-Site) ---
  async listPurchaseOrders(companyId: string) {
    return this.prisma.purchaseOrder.findMany({
      where: { companyId },
      include: {
        supplier: true,
        project: {
          select: {
            id: true,
            code: true,
            name: true,
            clientName: true,
            customer: { select: { id: true, code: true, name: true } },
          },
        },
        site: { select: { id: true, code: true, name: true } },
        destinationWarehouse: { select: { id: true, code: true, name: true, type: true } },
        items: { include: { material: true } },
        goodsReceiptNotes: {
          select: { id: true, grnNumber: true, receivedDate: true, totalAmount: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createPurchaseOrder(
    companyId: string,
    actorUserId: string,
    dto: {
      prId?: string;
      quotationId?: string;
      supplierId: string;
      projectId: string;
      siteId?: string;
      destinationType: PurchaseDestinationType;
      orderDate: string;
      expectedDeliveryDate?: string;
      notes?: string;
      items: Array<{
        materialId: string;
        orderedQty: number;
        unitRate: number;
        gstRate?: number;
      }>;
    },
  ) {
    if (!dto.items?.length) {
      throw new BadRequestException('Purchase order requires at least one line item');
    }

    const [company, supplier, project] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: companyId } }),
      this.prisma.supplier.findFirst({ where: { id: dto.supplierId, companyId } }),
      this.prisma.project.findFirst({ where: { id: dto.projectId, companyId } }),
    ]);
    if (!company || !supplier || !project) {
      throw new NotFoundException('Company, supplier, or project not found');
    }

    let destinationWarehouse;
    let resolvedSiteId: string | null = null;
    if (dto.destinationType === PurchaseDestinationType.SITE) {
      if (!dto.siteId) {
        throw new BadRequestException('siteId is required for direct-to-site Purchase Orders');
      }
      const site = await this.prisma.site.findFirst({
        where: { id: dto.siteId, projectId: project.id, companyId },
        include: { warehouse: true },
      });
      if (!site || !site.warehouse) {
        throw new NotFoundException('Site or its site store warehouse not found');
      }
      resolvedSiteId = site.id;
      destinationWarehouse = site.warehouse;
    } else {
      destinationWarehouse = await this.prisma.warehouse.findFirst({
        where: { companyId, type: 'CENTRAL', isActive: true },
      });
      if (!destinationWarehouse) {
        throw new NotFoundException('Central warehouse not configured for company');
      }
      resolvedSiteId = dto.siteId || null;
    }

    let subtotal = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;
    let igstTotal = 0;
    let grandTotal = 0;

    const poItems = dto.items.map((item) => {
      if (item.orderedQty <= 0 || item.unitRate < 0) {
        throw new BadRequestException('Ordered qty must be positive and rate non-negative');
      }
      const taxable = roundMoney(item.orderedQty * item.unitRate);
      const gst = calculateGstBreakdown(
        taxable,
        item.gstRate ?? 18,
        company.stateCode,
        supplier.stateCode,
      );
      subtotal = roundMoney(subtotal + gst.taxableAmount);
      cgstTotal = roundMoney(cgstTotal + gst.cgstAmount);
      sgstTotal = roundMoney(sgstTotal + gst.sgstAmount);
      igstTotal = roundMoney(igstTotal + gst.igstAmount);
      grandTotal = roundMoney(grandTotal + gst.totalAmount);

      return {
        materialId: item.materialId,
        orderedQty: item.orderedQty,
        unitRate: item.unitRate,
        gstRate: item.gstRate ?? 18,
        cgstAmount: gst.cgstAmount,
        sgstAmount: gst.sgstAmount,
        igstAmount: gst.igstAmount,
        totalAmount: gst.totalAmount,
      };
    });

    const poCount = await this.prisma.purchaseOrder.count({ where: { companyId } });
    const poNumber = `PO-${String(poCount + 1).padStart(5, '0')}`;

    const po = await this.prisma.$transaction(async (tx) => {
      const created = await tx.purchaseOrder.create({
        data: {
          companyId,
          poNumber,
          prId: dto.prId || null,
          quotationId: dto.quotationId || null,
          supplierId: supplier.id,
          projectId: project.id,
          siteId: resolvedSiteId,
          destinationType: dto.destinationType,
          destinationWarehouseId: destinationWarehouse.id,
          orderDate: new Date(`${dto.orderDate.slice(0, 10)}T00:00:00.000Z`),
          expectedDeliveryDate: dto.expectedDeliveryDate
            ? new Date(`${dto.expectedDeliveryDate.slice(0, 10)}T00:00:00.000Z`)
            : null,
          status: PurchaseOrderStatus.DRAFT,
          subtotal,
          cgstTotal,
          sgstTotal,
          igstTotal,
          grandTotal,
          notes: dto.notes?.trim() || null,
          createdById: actorUserId,
          items: { create: poItems },
        },
        include: {
          supplier: true,
          project: true,
          site: true,
          destinationWarehouse: true,
          items: { include: { material: true } },
        },
      });

      if (dto.prId) {
        await tx.purchaseRequisition.updateMany({
          where: { id: dto.prId, companyId },
          data: { status: PurchaseRequisitionStatus.CONVERTED },
        });
      }

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'PurchaseOrder',
          entityId: created.id,
          action: 'CREATED',
          afterData: { poNumber, destinationType: dto.destinationType, grandTotal },
        },
        tx,
      );

      return created;
    });

    return po;
  }

  async approvePurchaseOrder(
    companyId: string,
    actorUserId: string,
    poId: string,
  ) {
    const po = await this.prisma.purchaseOrder.findFirst({
      where: { id: poId, companyId },
    });
    if (!po) {
      throw new NotFoundException('Purchase order not found');
    }
    if (po.status !== PurchaseOrderStatus.DRAFT) {
      throw new BadRequestException(`Purchase order is already ${po.status}`);
    }
    const updated = await this.prisma.purchaseOrder.update({
      where: { id: po.id },
      data: {
        status: PurchaseOrderStatus.APPROVED,
        approvedById: actorUserId,
        approvedAt: new Date(),
      },
      include: {
        supplier: true,
        destinationWarehouse: true,
        items: { include: { material: true } },
      },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'PurchaseOrder',
      entityId: po.id,
      action: 'APPROVED',
    });
    return updated;
  }

  // --- Goods Receipt Notes (GRN -> Immutable Stock Movement + Balanced Accounting Journal) ---
  async listGrns(companyId: string) {
    return this.prisma.goodsReceiptNote.findMany({
      where: { companyId },
      include: {
        po: { select: { id: true, poNumber: true, destinationType: true } },
        supplier: { select: { id: true, code: true, name: true } },
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
        warehouse: { select: { id: true, code: true, name: true, type: true } },
        items: { include: { material: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createGrn(
    companyId: string,
    actorUserId: string,
    dto: {
      poId: string;
      receivedDate: string;
      challanNumber?: string;
      invoiceNumber?: string;
      vehicleNumber?: string;
      notes?: string;
      items: Array<{
        poItemId: string;
        acceptedQty: number;
        rejectedQty?: number;
        remarks?: string;
      }>;
    },
  ) {
    if (!dto.items?.length) {
      throw new BadRequestException('GRN must include at least one received item');
    }

    return this.prisma.$transaction(async (tx) => {
      const [po, company] = await Promise.all([
        tx.purchaseOrder.findFirst({
          where: { id: dto.poId, companyId },
          include: {
            supplier: true,
            items: { include: { material: true } },
          },
        }),
        tx.company.findUnique({ where: { id: companyId } }),
      ]);
      if (!po || !company) {
        throw new NotFoundException('Purchase order not found');
      }
      if (
        po.status !== PurchaseOrderStatus.APPROVED &&
        po.status !== PurchaseOrderStatus.PARTIALLY_RECEIVED
      ) {
        throw new BadRequestException(
          `Cannot receive GRN for PO in status ${po.status}. Approve PO first.`,
        );
      }

      const poItemMap = new Map(po.items.map((i) => [i.id, i]));
      let subtotalAmount = 0;
      let cgstAmount = 0;
      let sgstAmount = 0;
      let igstAmount = 0;
      let totalAmount = 0;

      const grnItemsData: Array<{
        poItemId: string;
        materialId: string;
        acceptedQty: number;
        rejectedQty: number;
        unitRate: number;
        gstRate: number;
        lineTotal: number;
        remarks: string | null;
      }> = [];

      for (const reqItem of dto.items) {
        const poItem = poItemMap.get(reqItem.poItemId);
        if (!poItem) {
          throw new NotFoundException(`PO item ${reqItem.poItemId} not found`);
        }
        const rejectedQty = reqItem.rejectedQty ?? 0;
        if (reqItem.acceptedQty <= 0 || rejectedQty < 0) {
          throw new BadRequestException('acceptedQty must be positive and rejectedQty non-negative');
        }
        const remaining =
          Math.round(
            (Number(poItem.orderedQty) - Number(poItem.receivedQty) + Number.EPSILON) * 1000,
          ) / 1000;
        if (reqItem.acceptedQty > remaining) {
          throw new BadRequestException(
            `Over-receipt blocked for ${poItem.material.name}: remaining ${remaining}, requested ${reqItem.acceptedQty}`,
          );
        }

        const unitRate = Number(poItem.unitRate);
        const gstRate = Number(poItem.gstRate);
        const taxable = roundMoney(reqItem.acceptedQty * unitRate);
        const gst = calculateGstBreakdown(
          taxable,
          gstRate,
          company.stateCode,
          po.supplier.stateCode,
        );

        subtotalAmount = roundMoney(subtotalAmount + gst.taxableAmount);
        cgstAmount = roundMoney(cgstAmount + gst.cgstAmount);
        sgstAmount = roundMoney(sgstAmount + gst.sgstAmount);
        igstAmount = roundMoney(igstAmount + gst.igstAmount);
        totalAmount = roundMoney(totalAmount + gst.totalAmount);

        grnItemsData.push({
          poItemId: poItem.id,
          materialId: poItem.materialId,
          acceptedQty: reqItem.acceptedQty,
          rejectedQty,
          unitRate,
          gstRate,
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
          subtotalAmount,
          cgstAmount,
          sgstAmount,
          igstAmount,
          totalAmount,
          receivedById: actorUserId,
          notes: dto.notes?.trim() || null,
          items: { create: grnItemsData },
        },
      });

      // Update PO received quantities + post immutable StockMovements into destinationWarehouseId
      for (const item of grnItemsData) {
        const poItem = poItemMap.get(item.poItemId)!;
        const newReceived =
          Math.round((Number(poItem.receivedQty) + item.acceptedQty + Number.EPSILON) * 1000) /
          1000;
        await tx.purchaseOrderItem.update({
          where: { id: poItem.id },
          data: { receivedQty: newReceived },
        });
        poItem.receivedQty = new Prisma.Decimal(newReceived);

        await this.inventory.applyMovement(tx, {
          companyId,
          movementType: StockMovementType.RECEIPT_PO,
          warehouseId: po.destinationWarehouseId,
          materialId: item.materialId,
          projectId: po.projectId,
          siteId: po.siteId,
          quantityDelta: item.acceptedQty,
          unitCost: item.unitRate,
          referenceType: 'GoodsReceiptNote',
          referenceId: grn.id,
          reason: `GRN ${grnNumber} against ${po.poNumber}`,
          createdById: actorUserId,
        });
      }

      const allReceived = po.items.every(
        (i) => Number(i.receivedQty) >= Number(i.orderedQty),
      );
      await tx.purchaseOrder.update({
        where: { id: po.id },
        data: {
          status: allReceived
            ? PurchaseOrderStatus.RECEIVED
            : PurchaseOrderStatus.PARTIALLY_RECEIVED,
        },
      });

      const journal = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: recDate,
          projectId: po.projectId,
          siteId: po.siteId,
          sourceType: 'GRN',
          sourceId: grn.id,
          narration: `GRN ${grnNumber} from ${po.supplier.name} (${po.poNumber})`,
          createdById: actorUserId,
          lines: [
            { accountCode: '1100', debit: subtotalAmount, credit: 0 },
            { accountCode: '1201', debit: cgstAmount, credit: 0 },
            { accountCode: '1202', debit: sgstAmount, credit: 0 },
            { accountCode: '1203', debit: igstAmount, credit: 0 },
            { accountCode: '2001', debit: 0, credit: totalAmount },
          ],
        },
        tx,
      );

      const finalized = await tx.goodsReceiptNote.update({
        where: { id: grn.id },
        data: { journalEntryId: journal.id },
        include: {
          po: true,
          supplier: true,
          warehouse: true,
          items: { include: { material: true } },
        },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'GoodsReceiptNote',
          entityId: grn.id,
          action: 'CREATED',
          afterData: { grnNumber, poNumber: po.poNumber, totalAmount, journalEntryId: journal.id },
        },
        tx,
      );

      return finalized;
    });
  }
}
