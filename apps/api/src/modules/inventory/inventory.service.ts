import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StockMovementType } from '@prisma/client';
import { roundMoney } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { AccountingService } from '../accounting/accounting.service';
import { QueueService } from '../../common/queue/queue.service';

export interface ApplyMovementInput {
  companyId: string;
  movementType: StockMovementType;
  warehouseId: string;
  materialId: string;
  projectId?: string | null;
  siteId?: string | null;
  quantityDelta: number;
  unitCost?: number;
  referenceType: string;
  referenceId: string;
  activityTag?: string | null;
  reason?: string | null;
  createdById: string;
}

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly accounting: AccountingService,
    private readonly queue: QueueService,
  ) {}

  async applyMovement(
    tx: Prisma.TransactionClient,
    input: ApplyMovementInput,
  ) {
    const qtyDelta = Math.round((input.quantityDelta + Number.EPSILON) * 1000) / 1000;
    if (qtyDelta === 0) {
      throw new BadRequestException('Stock movement quantity cannot be zero');
    }

    const material = await tx.material.findFirst({
      where: { id: input.materialId, companyId: input.companyId },
    });
    if (!material) {
      throw new NotFoundException('Material not found in company');
    }

    const warehouse = await tx.warehouse.findFirst({
      where: { id: input.warehouseId, companyId: input.companyId, isActive: true },
    });
    if (!warehouse) {
      throw new NotFoundException('Warehouse not found in company');
    }

    const existingBal = await tx.inventoryBalance.findUnique({
      where: {
        companyId_warehouseId_materialId: {
          companyId: input.companyId,
          warehouseId: input.warehouseId,
          materialId: input.materialId,
        },
      },
    });

    const currentQty = Number(existingBal?.quantityOnHand ?? 0);
    const currentAvgCost = Number(existingBal?.averageCost ?? material.standardRate ?? 0);
    const nextQty = Math.round((currentQty + qtyDelta + Number.EPSILON) * 1000) / 1000;

    if (nextQty < 0) {
      throw new BadRequestException(
        `Insufficient stock in ${warehouse.name} for ${material.name} (available: ${currentQty} ${material.uom}, requested reduction: ${Math.abs(qtyDelta)})`,
      );
    }

    let effectiveUnitCost =
      input.unitCost !== undefined && input.unitCost > 0
        ? roundMoney(input.unitCost)
        : currentAvgCost;

    let nextAvgCost = currentAvgCost;
    if (qtyDelta > 0) {
      const prevVal = currentQty * currentAvgCost;
      const inVal = qtyDelta * effectiveUnitCost;
      nextAvgCost = nextQty > 0 ? roundMoney((prevVal + inVal) / nextQty) : effectiveUnitCost;
    }

    await tx.inventoryBalance.upsert({
      where: {
        companyId_warehouseId_materialId: {
          companyId: input.companyId,
          warehouseId: input.warehouseId,
          materialId: input.materialId,
        },
      },
      update: {
        quantityOnHand: nextQty,
        averageCost: nextAvgCost,
      },
      create: {
        companyId: input.companyId,
        warehouseId: input.warehouseId,
        materialId: input.materialId,
        quantityOnHand: nextQty,
        averageCost: nextAvgCost,
      },
    });

    const moveCount = await tx.stockMovement.count({
      where: { companyId: input.companyId },
    });
    const movementNumber = `STK-${String(moveCount + 1).padStart(6, '0')}`;
    const totalCost = roundMoney(Math.abs(qtyDelta) * effectiveUnitCost);

    const movement = await tx.stockMovement.create({
      data: {
        companyId: input.companyId,
        movementNumber,
        movementType: input.movementType,
        warehouseId: input.warehouseId,
        materialId: input.materialId,
        projectId: input.projectId ?? null,
        siteId: input.siteId ?? null,
        quantityDelta: qtyDelta,
        unitCost: effectiveUnitCost,
        totalCost,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        activityTag: input.activityTag ?? null,
        reason: input.reason ?? null,
        createdById: input.createdById,
      },
    });

    if (nextQty <= Number(material.reorderLevel)) {
      await this.queue.enqueue(
        'inventory-alerts',
        'LOW_STOCK_THRESHOLD',
        {
          warehouseId: warehouse.id,
          warehouseName: warehouse.name,
          materialId: material.id,
          materialName: material.name,
          quantityOnHand: nextQty,
          reorderLevel: Number(material.reorderLevel),
        },
        input.companyId,
      );
    }

    return { movement, balanceQty: nextQty, unitCost: effectiveUnitCost, totalCost };
  }

  async listWarehouses(companyId: string) {
    return this.prisma.warehouse.findMany({
      where: { companyId },
      include: {
        site: {
          select: {
            id: true,
            code: true,
            name: true,
            project: { select: { id: true, code: true, name: true } },
          },
        },
      },
      orderBy: [{ type: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async listBalances(companyId: string, warehouseId?: string) {
    return this.prisma.inventoryBalance.findMany({
      where: {
        companyId,
        ...(warehouseId ? { warehouseId } : {}),
      },
      include: {
        warehouse: {
          include: {
            site: { select: { id: true, code: true, name: true, projectId: true } },
          },
        },
        material: true,
      },
      orderBy: [{ warehouse: { type: 'asc' } }, { material: { name: 'asc' } }],
    });
  }

  async listMovements(
    companyId: string,
    filters: { warehouseId?: string; materialId?: string; movementType?: StockMovementType },
  ) {
    return this.prisma.stockMovement.findMany({
      where: {
        companyId,
        ...(filters.warehouseId ? { warehouseId: filters.warehouseId } : {}),
        ...(filters.materialId ? { materialId: filters.materialId } : {}),
        ...(filters.movementType ? { movementType: filters.movementType } : {}),
      },
      include: {
        warehouse: { select: { id: true, code: true, name: true, type: true } },
        material: { select: { id: true, sku: true, name: true, uom: true } },
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async transferStock(
    companyId: string,
    actorUserId: string,
    dto: {
      fromWarehouseId: string;
      toWarehouseId: string;
      projectId: string;
      siteId?: string;
      transferDate: string;
      notes?: string;
      items: Array<{ materialId: string; quantity: number }>;
    },
  ) {
    if (dto.fromWarehouseId === dto.toWarehouseId) {
      throw new BadRequestException('Source and destination warehouses must be different');
    }
    if (!dto.items?.length) {
      throw new BadRequestException('At least one material item is required for transfer');
    }

    return this.prisma.$transaction(async (tx) => {
      const project = await tx.project.findFirst({
        where: { id: dto.projectId, companyId },
      });
      if (!project) {
        throw new NotFoundException('Project not found in company');
      }

      const [fromWh, toWh] = await Promise.all([
        tx.warehouse.findFirst({ where: { id: dto.fromWarehouseId, companyId } }),
        tx.warehouse.findFirst({ where: { id: dto.toWarehouseId, companyId } }),
      ]);
      if (!fromWh || !toWh) {
        throw new NotFoundException('Source or destination warehouse not found');
      }

      const resolvedSiteId = dto.siteId || toWh.siteId || fromWh.siteId || null;
      const transferCount = await tx.stockTransfer.count({ where: { companyId } });
      const transferNumber = `TRF-${String(transferCount + 1).padStart(5, '0')}`;

      const transfer = await tx.stockTransfer.create({
        data: {
          companyId,
          transferNumber,
          fromWarehouseId: fromWh.id,
          toWarehouseId: toWh.id,
          projectId: project.id,
          siteId: resolvedSiteId,
          transferDate: new Date(`${dto.transferDate.slice(0, 10)}T00:00:00.000Z`),
          notes: dto.notes?.trim() || null,
          createdById: actorUserId,
        },
      });

      for (const item of dto.items) {
        if (item.quantity <= 0) {
          throw new BadRequestException('Transfer quantity must be positive');
        }
        const outRes = await this.applyMovement(tx, {
          companyId,
          movementType: StockMovementType.TRANSFER_OUT,
          warehouseId: fromWh.id,
          materialId: item.materialId,
          projectId: project.id,
          siteId: resolvedSiteId,
          quantityDelta: -item.quantity,
          referenceType: 'StockTransfer',
          referenceId: transfer.id,
          reason: `Transfer ${transferNumber} to ${toWh.name}`,
          createdById: actorUserId,
        });

        await this.applyMovement(tx, {
          companyId,
          movementType: StockMovementType.TRANSFER_IN,
          warehouseId: toWh.id,
          materialId: item.materialId,
          projectId: project.id,
          siteId: resolvedSiteId,
          quantityDelta: item.quantity,
          unitCost: outRes.unitCost,
          referenceType: 'StockTransfer',
          referenceId: transfer.id,
          reason: `Transfer ${transferNumber} from ${fromWh.name}`,
          createdById: actorUserId,
        });

        await tx.stockTransferItem.create({
          data: {
            transferId: transfer.id,
            materialId: item.materialId,
            quantity: item.quantity,
            unitCost: outRes.unitCost,
          },
        });
      }

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'StockTransfer',
          entityId: transfer.id,
          action: 'COMPLETED',
          afterData: { transferNumber, from: fromWh.code, to: toWh.code, items: dto.items },
        },
        tx,
      );

      return tx.stockTransfer.findUnique({
        where: { id: transfer.id },
        include: {
          fromWarehouse: true,
          toWarehouse: true,
          items: { include: { material: true } },
        },
      });
    });
  }

  async recordIssuance(
    companyId: string,
    actorUserId: string,
    dto: {
      warehouseId: string;
      materialId: string;
      projectId: string;
      siteId: string;
      quantity: number;
      activityTag: string;
      notes?: string;
    },
  ) {
    if (dto.quantity <= 0) {
      throw new BadRequestException('Issuance quantity must be positive');
    }
    return this.prisma.$transaction(async (tx) => {
      const site = await tx.site.findFirst({
        where: { id: dto.siteId, projectId: dto.projectId, companyId },
      });
      if (!site) {
        throw new NotFoundException('Site not found for project in company');
      }
      const res = await this.applyMovement(tx, {
        companyId,
        movementType: StockMovementType.ISSUE_TO_WORK,
        warehouseId: dto.warehouseId,
        materialId: dto.materialId,
        projectId: dto.projectId,
        siteId: dto.siteId,
        quantityDelta: -dto.quantity,
        referenceType: 'MaterialIssuance',
        referenceId: `${dto.siteId}:${Date.now()}`,
        activityTag: dto.activityTag.trim(),
        reason: dto.notes?.trim() || `Issued to work crew (${dto.activityTag})`,
        createdById: actorUserId,
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'StockMovement',
          entityId: res.movement.id,
          action: 'MATERIAL_ISSUED',
          afterData: res.movement,
        },
        tx,
      );
      return res.movement;
    });
  }

  async recordConsumption(
    companyId: string,
    actorUserId: string,
    dto: {
      warehouseId: string;
      materialId: string;
      projectId: string;
      siteId: string;
      quantity: number;
      activityTag: string;
      notes?: string;
    },
  ) {
    if (dto.quantity <= 0) {
      throw new BadRequestException('Consumption quantity must be positive');
    }
    return this.prisma.$transaction(async (tx) => {
      const site = await tx.site.findFirst({
        where: { id: dto.siteId, projectId: dto.projectId, companyId },
      });
      if (!site) {
        throw new NotFoundException('Site not found for project in company');
      }

      const res = await this.applyMovement(tx, {
        companyId,
        movementType: StockMovementType.CONSUMPTION,
        warehouseId: dto.warehouseId,
        materialId: dto.materialId,
        projectId: dto.projectId,
        siteId: dto.siteId,
        quantityDelta: -dto.quantity,
        referenceType: 'MaterialConsumption',
        referenceId: `${dto.siteId}:${Date.now()}`,
        activityTag: dto.activityTag.trim(),
        reason: dto.notes?.trim() || `Consumed in ${dto.activityTag}`,
        createdById: actorUserId,
      });

      if (res.totalCost > 0) {
        await this.accounting.postBalancedJournal(
          {
            companyId,
            entryDate: new Date(),
            projectId: dto.projectId,
            siteId: dto.siteId,
            sourceType: 'MATERIAL_CONSUMPTION',
            sourceId: res.movement.id,
            narration: `Material consumption ${res.movement.movementNumber} (${dto.activityTag})`,
            createdById: actorUserId,
            lines: [
              { accountCode: '5002', debit: res.totalCost, credit: 0 },
              { accountCode: '1100', debit: 0, credit: res.totalCost },
            ],
          },
          tx,
        );
      }

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'StockMovement',
          entityId: res.movement.id,
          action: 'MATERIAL_CONSUMED',
          afterData: res.movement,
        },
        tx,
      );

      return res.movement;
    });
  }

  async recordWastageOrReturn(
    companyId: string,
    actorUserId: string,
    dto: {
      movementType: 'WASTAGE' | 'RETURN_TO_SUPPLIER' | 'RETURN_TO_WAREHOUSE';
      warehouseId: string;
      targetWarehouseId?: string;
      materialId: string;
      projectId: string;
      siteId?: string;
      quantity: number;
      reason: string;
    },
  ) {
    if (dto.quantity <= 0) {
      throw new BadRequestException('Quantity must be positive');
    }
    return this.prisma.$transaction(async (tx) => {
      const project = await tx.project.findFirst({
        where: { id: dto.projectId, companyId },
      });
      if (!project) {
        throw new NotFoundException('Project not found in company');
      }

      if (dto.movementType === 'RETURN_TO_WAREHOUSE') {
        if (!dto.targetWarehouseId) {
          throw new BadRequestException('targetWarehouseId is required for RETURN_TO_WAREHOUSE');
        }
        const outRes = await this.applyMovement(tx, {
          companyId,
          movementType: StockMovementType.TRANSFER_OUT,
          warehouseId: dto.warehouseId,
          materialId: dto.materialId,
          projectId: dto.projectId,
          siteId: dto.siteId ?? null,
          quantityDelta: -dto.quantity,
          referenceType: 'SiteReturn',
          referenceId: `${dto.warehouseId}:${Date.now()}`,
          reason: dto.reason,
          createdById: actorUserId,
        });
        const inRes = await this.applyMovement(tx, {
          companyId,
          movementType: StockMovementType.RETURN_TO_WAREHOUSE,
          warehouseId: dto.targetWarehouseId,
          materialId: dto.materialId,
          projectId: dto.projectId,
          siteId: dto.siteId ?? null,
          quantityDelta: dto.quantity,
          unitCost: outRes.unitCost,
          referenceType: 'SiteReturn',
          referenceId: outRes.movement.id,
          reason: dto.reason,
          createdById: actorUserId,
        });
        return inRes.movement;
      }

      const movType =
        dto.movementType === 'WASTAGE'
          ? StockMovementType.WASTAGE
          : StockMovementType.RETURN_TO_SUPPLIER;

      const res = await this.applyMovement(tx, {
        companyId,
        movementType: movType,
        warehouseId: dto.warehouseId,
        materialId: dto.materialId,
        projectId: dto.projectId,
        siteId: dto.siteId ?? null,
        quantityDelta: -dto.quantity,
        referenceType: dto.movementType,
        referenceId: `${dto.warehouseId}:${Date.now()}`,
        reason: dto.reason,
        createdById: actorUserId,
      });

      if (res.totalCost > 0) {
        const debitCode = dto.movementType === 'WASTAGE' ? '5003' : '2001';
        await this.accounting.postBalancedJournal(
          {
            companyId,
            entryDate: new Date(),
            projectId: dto.projectId,
            siteId: dto.siteId ?? null,
            sourceType: dto.movementType,
            sourceId: res.movement.id,
            narration: `${dto.movementType} ${res.movement.movementNumber}: ${dto.reason}`,
            createdById: actorUserId,
            lines: [
              { accountCode: debitCode, debit: res.totalCost, credit: 0 },
              { accountCode: '1100', debit: 0, credit: res.totalCost },
            ],
          },
          tx,
        );
      }

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'StockMovement',
          entityId: res.movement.id,
          action: dto.movementType,
          afterData: res.movement,
        },
        tx,
      );

      return res.movement;
    });
  }
}
