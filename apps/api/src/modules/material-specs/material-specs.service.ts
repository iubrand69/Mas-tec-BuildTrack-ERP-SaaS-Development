import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CLIENT_MATERIAL_STAGES, roundQty } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';

@Injectable()
export class MaterialSpecsService {
  private readonly seedingInFlight = new Map<string, Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private ensureDefaultCatalog(companyId: string): Promise<void> {
    const existing = this.seedingInFlight.get(companyId);
    if (existing) return existing;
    const job = this.ensureDefaultCatalogInternal(companyId).finally(() => {
      this.seedingInFlight.delete(companyId);
    });
    this.seedingInFlight.set(companyId, job);
    return job;
  }

  private async ensureDefaultCatalogInternal(companyId: string): Promise<void> {
    const existing = await this.prisma.materialBrandCatalog.findMany({
      where: { companyId },
      select: { stageCode: true, materialName: true },
    });
    const existingKeys = new Set(
      existing.map((r) => `${r.stageCode}::${r.materialName.trim().toLowerCase()}`),
    );

    const toCreate: Array<{
      companyId: string;
      stageCode: string;
      stageTitle: string;
      materialCategory: string;
      materialName: string;
      brandName: string;
      specification: string;
      quality: string;
      isActive: boolean;
    }> = [];

    for (const stage of CLIENT_MATERIAL_STAGES) {
      for (const item of stage.items) {
        const key = `${stage.stageCode}::${item.materialName.trim().toLowerCase()}`;
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          toCreate.push({
            companyId,
            stageCode: stage.stageCode,
            stageTitle: stage.stageTitle,
            materialCategory: stage.shortLabel,
            materialName: item.materialName,
            brandName: 'Standard / Select Brand',
            specification: item.defaultApplication,
            quality: 'Project Spec Template',
            isActive: true,
          });
        }
      }
    }

    if (toCreate.length > 0) {
      await this.prisma.materialBrandCatalog.createMany({ data: toCreate });
    }
  }

  private async nextSeqNumber(companyId: string): Promise<string> {
    const yr = new Date().getFullYear();
    const count = await this.prisma.clientMaterialSchedule.count({ where: { companyId } });
    return `SPEC-${yr}-${String(count + 1).padStart(4, '0')}`;
  }

  async getMeta(companyId: string) {
    await this.ensureDefaultCatalog(companyId);
    const [projects, sites, customers, materials, boqs, brandCatalogs] = await Promise.all([
      this.prisma.project.findMany({
        where: { companyId },
        select: { id: true, code: true, name: true, projectCategory: true, status: true, clientName: true, customerId: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.site.findMany({
        where: { companyId, isActive: true },
        select: { id: true, code: true, name: true, address: true, projectId: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.customer.findMany({
        where: { companyId, isActive: true },
        select: { id: true, code: true, name: true, companyName: true, phone: true, email: true, address: true, siteAddress: true },
        orderBy: { name: 'asc' },
      }),
      // Intentionally omit cost/rate columns from Client Material Selection metadata
      this.prisma.material.findMany({
        where: { companyId, isActive: true },
        select: { id: true, sku: true, name: true, category: true, uom: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.calculatorBoq.findMany({
        where: { companyId },
        select: {
          id: true,
          boqNumber: true,
          title: true,
          projectId: true,
          items: { select: { id: true, itemName: true, unit: true, quantity: true, materialId: true, sectionName: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.materialBrandCatalog.findMany({
        where: { companyId, isActive: true },
        include: { material: { select: { id: true, sku: true, name: true, uom: true } } },
        orderBy: [{ stageCode: 'asc' }, { materialName: 'asc' }, { brandName: 'asc' }],
      }),
    ]);

    return {
      stages: CLIENT_MATERIAL_STAGES,
      projects,
      sites,
      customers,
      materials,
      boqs,
      brandCatalogs,
    };
  }

  async getDashboard(companyId: string) {
    await this.ensureDefaultCatalog(companyId);
    const [schedules, projectCount, catalogCount] = await Promise.all([
      this.prisma.clientMaterialSchedule.findMany({
        where: { companyId },
        include: {
          project: { select: { id: true, code: true, name: true, projectCategory: true } },
          customer: { select: { id: true, code: true, name: true } },
          _count: { select: { items: true, revisions: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.project.count({ where: { companyId } }),
      this.prisma.materialBrandCatalog.count({ where: { companyId, isActive: true } }),
    ]);

    return {
      totalProjects: projectCount,
      totalSchedules: schedules.length,
      catalogCount,
      draftCount: schedules.filter((s) => s.status === 'DRAFT').length,
      pendingApprovalCount: schedules.filter((s) => s.status === 'PENDING_APPROVAL').length,
      approvedCount: schedules.filter((s) => s.status === 'APPROVED').length,
      changeRequestedCount: schedules.filter((s) => s.status === 'CHANGES_REQUESTED').length,
      rejectedCount: schedules.filter((s) => s.status === 'REJECTED').length,
      recentSchedules: schedules.slice(0, 12),
    };
  }

  // BRAND & PRODUCT CATALOGUE CRUD
  async listCatalog(companyId: string, filters?: { stageCode?: string; search?: string }) {
    await this.ensureDefaultCatalog(companyId);
    const search = filters?.search?.trim();
    return this.prisma.materialBrandCatalog.findMany({
      where: {
        companyId,
        isActive: true,
        ...(filters?.stageCode ? { stageCode: filters.stageCode } : {}),
        ...(search
          ? {
              OR: [
                { materialName: { contains: search, mode: 'insensitive' } },
                { brandName: { contains: search, mode: 'insensitive' } },
                { modelNumber: { contains: search, mode: 'insensitive' } },
                { specification: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { material: { select: { id: true, sku: true, name: true, uom: true } } },
      orderBy: [{ stageCode: 'asc' }, { materialName: 'asc' }, { brandName: 'asc' }],
    });
  }

  async createCatalogItem(companyId: string, actorUserId: string, dto: any) {
    const stageDef = CLIENT_MATERIAL_STAGES.find((s) => s.stageCode === dto.stageCode);
    const created = await this.prisma.materialBrandCatalog.create({
      data: {
        companyId,
        stageCode: dto.stageCode,
        stageTitle: dto.stageTitle?.trim() || stageDef?.stageTitle || dto.stageCode,
        materialCategory: dto.materialCategory?.trim() || stageDef?.shortLabel || dto.stageCode,
        materialName: String(dto.materialName).trim(),
        brandName: String(dto.brandName).trim(),
        productSeries: dto.productSeries?.trim() || null,
        modelNumber: dto.modelNumber?.trim() || null,
        grade: dto.grade?.trim() || null,
        size: dto.size?.trim() || null,
        thickness: dto.thickness?.trim() || null,
        specification: dto.specification?.trim() || null,
        colour: dto.colour?.trim() || null,
        finish: dto.finish?.trim() || null,
        quality: dto.quality?.trim() || null,
        imageUrl: dto.imageUrl?.trim() || null,
        datasheetUrl: dto.datasheetUrl?.trim() || null,
        warrantyInfo: dto.warrantyInfo?.trim() || null,
        manufacturerDetails: dto.manufacturerDetails?.trim() || null,
        materialId: dto.materialId || null,
      },
      include: { material: { select: { id: true, sku: true, name: true, uom: true } } },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'MaterialBrandCatalog',
      entityId: created.id,
      action: 'CREATED',
      afterData: { brandName: created.brandName, materialName: created.materialName, stageCode: created.stageCode },
    });

    return created;
  }

  async updateCatalogItem(companyId: string, actorUserId: string, id: string, dto: any) {
    const existing = await this.prisma.materialBrandCatalog.findFirst({ where: { id, companyId } });
    if (!existing) throw new NotFoundException('Catalogue item not found');

    const updated = await this.prisma.materialBrandCatalog.update({
      where: { id },
      data: {
        stageCode: dto.stageCode ?? existing.stageCode,
        stageTitle: dto.stageTitle !== undefined ? dto.stageTitle?.trim() || null : existing.stageTitle,
        materialCategory: dto.materialCategory?.trim() || existing.materialCategory,
        materialName: dto.materialName?.trim() || existing.materialName,
        brandName: dto.brandName?.trim() || existing.brandName,
        productSeries: dto.productSeries !== undefined ? dto.productSeries?.trim() || null : existing.productSeries,
        modelNumber: dto.modelNumber !== undefined ? dto.modelNumber?.trim() || null : existing.modelNumber,
        grade: dto.grade !== undefined ? dto.grade?.trim() || null : existing.grade,
        size: dto.size !== undefined ? dto.size?.trim() || null : existing.size,
        thickness: dto.thickness !== undefined ? dto.thickness?.trim() || null : existing.thickness,
        specification: dto.specification !== undefined ? dto.specification?.trim() || null : existing.specification,
        colour: dto.colour !== undefined ? dto.colour?.trim() || null : existing.colour,
        finish: dto.finish !== undefined ? dto.finish?.trim() || null : existing.finish,
        quality: dto.quality !== undefined ? dto.quality?.trim() || null : existing.quality,
        imageUrl: dto.imageUrl !== undefined ? dto.imageUrl?.trim() || null : existing.imageUrl,
        datasheetUrl: dto.datasheetUrl !== undefined ? dto.datasheetUrl?.trim() || null : existing.datasheetUrl,
        warrantyInfo: dto.warrantyInfo !== undefined ? dto.warrantyInfo?.trim() || null : existing.warrantyInfo,
        manufacturerDetails: dto.manufacturerDetails !== undefined ? dto.manufacturerDetails?.trim() || null : existing.manufacturerDetails,
        materialId: dto.materialId !== undefined ? dto.materialId || null : existing.materialId,
      },
      include: { material: { select: { id: true, sku: true, name: true, uom: true } } },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'MaterialBrandCatalog',
      entityId: updated.id,
      action: 'UPDATED',
      afterData: { brandName: updated.brandName, materialName: updated.materialName },
    });

    return updated;
  }

  async deleteCatalogItem(companyId: string, actorUserId: string, id: string) {
    const existing = await this.prisma.materialBrandCatalog.findFirst({ where: { id, companyId } });
    if (!existing) throw new NotFoundException('Catalogue item not found');
    await this.prisma.materialBrandCatalog.update({ where: { id }, data: { isActive: false } });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'MaterialBrandCatalog',
      entityId: id,
      action: 'DEACTIVATED',
    });
    return { deleted: true };
  }

  // SCHEDULE CRUD & WORKFLOW
  private normalizeItems(rawItems: any[]) {
    return (rawItems || []).map((it, idx) => {
      const stageDef = CLIENT_MATERIAL_STAGES.find((s) => s.stageCode === it.stageCode);
      const isAlt = Boolean(it.isAlternative);
      return {
        stageCode: String(it.stageCode || 'CUSTOM'),
        stageTitle: String(it.stageTitle || stageDef?.stageTitle || it.materialCategory || 'Custom Stage').trim(),
        stageOrder: Number(it.stageOrder ?? stageDef?.stageOrder ?? 99),
        materialCategory: String(it.materialCategory || stageDef?.shortLabel || 'Custom').trim(),
        materialName: String(it.materialName || 'Material').trim(),
        brandName: it.brandName?.trim() || null,
        productSeries: it.productSeries?.trim() || null,
        modelNumber: it.modelNumber?.trim() || null,
        grade: it.grade?.trim() || null,
        size: it.size?.trim() || null,
        thickness: it.thickness?.trim() || null,
        colour: it.colour?.trim() || null,
        finish: it.finish?.trim() || null,
        quality: it.quality?.trim() || null,
        technicalSpec: it.technicalSpec?.trim() || null,
        applicationArea: it.applicationArea?.trim() || null,
        floorName: it.floorName?.trim() || null,
        roomName: it.roomName?.trim() || null,
        manufacturer: it.manufacturer?.trim() || null,
        imageUrl: it.imageUrl?.trim() || null,
        referenceUrl: it.referenceUrl?.trim() || null,
        remarks: it.remarks?.trim() || null,
        catalogId: it.catalogId || null,
        materialId: it.materialId || null,
        boqItemRef: it.boqItemRef?.trim() || null,
        isAlternative: isAlt,
        parentItemId: it.parentItemId || null,
        optionStatus: String(it.optionStatus || (isAlt ? 'ALTERNATIVE' : 'SELECTED')),
        clientNote: it.clientNote?.trim() || null,
        sortOrder: idx,
      };
    });
  }

  async listSchedules(companyId: string, filters?: { projectId?: string; customerId?: string; status?: string }) {
    return this.prisma.clientMaterialSchedule.findMany({
      where: {
        companyId,
        ...(filters?.projectId ? { projectId: filters.projectId } : {}),
        ...(filters?.customerId ? { customerId: filters.customerId } : {}),
        ...(filters?.status ? { status: filters.status } : {}),
      },
      include: {
        project: { select: { id: true, code: true, name: true, projectCategory: true } },
        site: { select: { id: true, code: true, name: true } },
        customer: { select: { id: true, code: true, name: true, phone: true } },
        items: { orderBy: [{ stageOrder: 'asc' }, { sortOrder: 'asc' }] },
        revisions: { orderBy: { revisionNumber: 'desc' } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getSchedule(companyId: string, id: string) {
    const sched = await this.prisma.clientMaterialSchedule.findFirst({
      where: { id, companyId },
      include: {
        project: { select: { id: true, code: true, name: true, projectCategory: true } },
        site: { select: { id: true, code: true, name: true, address: true } },
        customer: { select: { id: true, code: true, name: true, phone: true, email: true, siteAddress: true } },
        items: {
          include: {
            material: { select: { id: true, sku: true, name: true, uom: true } },
          },
          orderBy: [{ stageOrder: 'asc' }, { sortOrder: 'asc' }],
        },
        revisions: { orderBy: { revisionNumber: 'desc' } },
      },
    });
    if (!sched) throw new NotFoundException('Material specification schedule not found');
    return sched;
  }

  async createSchedule(companyId: string, actorUserId: string, dto: any) {
    const scheduleNumber = await this.nextSeqNumber(companyId);
    const items = this.normalizeItems(dto.items || []);

    const created = await this.prisma.clientMaterialSchedule.create({
      data: {
        companyId,
        scheduleNumber,
        title: String(dto.title || 'Project Material Specification Schedule').trim(),
        projectId: dto.projectId || null,
        siteId: dto.siteId || null,
        customerId: dto.customerId || null,
        clientName: dto.clientName?.trim() || null,
        siteAddress: dto.siteAddress?.trim() || null,
        projectOverview: dto.projectOverview?.trim() || null,
        status: 'DRAFT',
        revisionNumber: 1,
        contractorSignedBy: dto.contractorSignedBy?.trim() || null,
        createdById: actorUserId,
        items: { create: items },
        revisions: {
          create: {
            revisionNumber: 1,
            status: 'DRAFT',
            changeReason: 'Initial schedule created',
            itemsSnapshot: items as any,
            createdById: actorUserId,
          },
        },
      },
      include: {
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
        customer: { select: { id: true, code: true, name: true, phone: true } },
        items: { orderBy: [{ stageOrder: 'asc' }, { sortOrder: 'asc' }] },
        revisions: { orderBy: { revisionNumber: 'desc' } },
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ClientMaterialSchedule',
      entityId: created.id,
      action: 'CREATED',
      afterData: { scheduleNumber: created.scheduleNumber, itemCount: items.length },
    });

    return created;
  }

  async updateSchedule(companyId: string, actorUserId: string, id: string, dto: any) {
    const existing = await this.getSchedule(companyId, id);
    const wasApproved = existing.status === 'APPROVED';
    const nextRevision = wasApproved ? existing.revisionNumber + 1 : existing.revisionNumber;
    // Per specification rule: changing an approved schedule creates a new revision and re-requests approval
    const nextStatus = wasApproved ? 'PENDING_APPROVAL' : existing.status;

    const normalized = dto.items ? this.normalizeItems(dto.items) : null;

    await this.prisma.$transaction(async (tx) => {
      if (normalized) {
        await tx.clientMaterialScheduleItem.deleteMany({ where: { scheduleId: existing.id } });
        if (normalized.length > 0) {
          await tx.clientMaterialScheduleItem.createMany({
            data: normalized.map((it) => ({ ...it, scheduleId: existing.id })),
          });
        }
      }

      await tx.clientMaterialSchedule.update({
        where: { id: existing.id },
        data: {
          title: dto.title?.trim() || existing.title,
          projectId: dto.projectId !== undefined ? dto.projectId || null : existing.projectId,
          siteId: dto.siteId !== undefined ? dto.siteId || null : existing.siteId,
          customerId: dto.customerId !== undefined ? dto.customerId || null : existing.customerId,
          clientName: dto.clientName !== undefined ? dto.clientName?.trim() || null : existing.clientName,
          siteAddress: dto.siteAddress !== undefined ? dto.siteAddress?.trim() || null : existing.siteAddress,
          projectOverview:
            dto.projectOverview !== undefined ? dto.projectOverview?.trim() || null : existing.projectOverview,
          contractorSignedBy:
            dto.contractorSignedBy !== undefined
              ? dto.contractorSignedBy?.trim() || null
              : existing.contractorSignedBy,
          status: nextStatus,
          revisionNumber: nextRevision,
          ...(wasApproved ? { approvedAt: null, clientSignedBy: null } : {}),
        },
      });

      if (wasApproved) {
        const snapshot = normalized || existing.items;
        await tx.clientMaterialScheduleRevision.create({
          data: {
            scheduleId: existing.id,
            revisionNumber: nextRevision,
            status: nextStatus,
            changeReason: dto.changeReason?.trim() || 'Modified after client approval — re-approval required',
            itemsSnapshot: snapshot as any,
            createdById: actorUserId,
          },
        });
      }
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ClientMaterialSchedule',
      entityId: existing.id,
      action: wasApproved ? 'REVISED_AFTER_APPROVAL' : 'UPDATED',
      afterData: { revisionNumber: nextRevision, status: nextStatus },
    });

    return this.getSchedule(companyId, existing.id);
  }

  async submitForApproval(companyId: string, actorUserId: string, id: string) {
    const existing = await this.getSchedule(companyId, id);
    if (existing.items.length === 0) {
      throw new BadRequestException('Select at least one material before submitting for client approval');
    }
    const updated = await this.prisma.clientMaterialSchedule.update({
      where: { id: existing.id },
      data: { status: 'PENDING_APPROVAL' },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ClientMaterialSchedule',
      entityId: existing.id,
      action: 'SUBMITTED_FOR_APPROVAL',
      afterData: { revisionNumber: existing.revisionNumber },
    });
    return updated;
  }

  async recordClientDecision(
    companyId: string,
    actorUserId: string,
    id: string,
    dto: {
      decision: 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED';
      clientComments?: string;
      clientSignedBy?: string;
      approvedItemIds?: string[];
      rejectedItemIds?: string[];
    },
  ) {
    const existing = await this.getSchedule(companyId, id);
    const valid = ['APPROVED', 'CHANGES_REQUESTED', 'REJECTED'];
    if (!valid.includes(dto.decision)) {
      throw new BadRequestException('Invalid client decision');
    }

    const approvedSet = new Set(dto.approvedItemIds || []);
    const rejectedSet = new Set(dto.rejectedItemIds || []);

    await this.prisma.$transaction(async (tx) => {
      if (approvedSet.size > 0) {
        await tx.clientMaterialScheduleItem.updateMany({
          where: { id: { in: Array.from(approvedSet) }, scheduleId: existing.id },
          data: { optionStatus: 'APPROVED' },
        });
      }
      if (rejectedSet.size > 0) {
        await tx.clientMaterialScheduleItem.updateMany({
          where: { id: { in: Array.from(rejectedSet) }, scheduleId: existing.id },
          data: { optionStatus: 'REJECTED' },
        });
      }
      if (dto.decision === 'APPROVED' && approvedSet.size === 0) {
        await tx.clientMaterialScheduleItem.updateMany({
          where: { scheduleId: existing.id, isAlternative: false },
          data: { optionStatus: 'APPROVED' },
        });
      }

      await tx.clientMaterialSchedule.update({
        where: { id: existing.id },
        data: {
          status: dto.decision,
          clientComments: dto.clientComments?.trim() || existing.clientComments,
          clientSignedBy: dto.clientSignedBy?.trim() || existing.clientSignedBy,
          approvedAt: dto.decision === 'APPROVED' ? new Date() : existing.approvedAt,
        },
      });

      const currentItems = await tx.clientMaterialScheduleItem.findMany({
        where: { scheduleId: existing.id },
        orderBy: [{ stageOrder: 'asc' }, { sortOrder: 'asc' }],
      });

      // Update or insert revision snapshot with client response
      await tx.clientMaterialScheduleRevision.upsert({
        where: {
          scheduleId_revisionNumber: {
            scheduleId: existing.id,
            revisionNumber: existing.revisionNumber,
          },
        },
        update: {
          status: dto.decision,
          clientComments: dto.clientComments?.trim() || null,
          itemsSnapshot: currentItems as any,
        },
        create: {
          scheduleId: existing.id,
          revisionNumber: existing.revisionNumber,
          status: dto.decision,
          changeReason: `Client decision: ${dto.decision}`,
          clientComments: dto.clientComments?.trim() || null,
          itemsSnapshot: currentItems as any,
          createdById: actorUserId,
        },
      });
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ClientMaterialSchedule',
      entityId: existing.id,
      action: `CLIENT_${dto.decision}`,
      afterData: {
        decision: dto.decision,
        revisionNumber: existing.revisionNumber,
        clientSignedBy: dto.clientSignedBy,
      },
    });

    return this.getSchedule(companyId, existing.id);
  }

  async deleteSchedule(companyId: string, actorUserId: string, id: string) {
    const existing = await this.getSchedule(companyId, id);
    if (existing.status === 'APPROVED') {
      throw new BadRequestException('Approved Material Schedules cannot be silently deleted.');
    }
    await this.prisma.clientMaterialSchedule.delete({ where: { id: existing.id } });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ClientMaterialSchedule',
      entityId: id,
      action: 'DELETED',
      beforeData: { scheduleNumber: existing.scheduleNumber },
    });
    return { deleted: true };
  }

  // READ-ONLY Stock & BOQ Specification Alignment Check (NEVER deducts stock or creates purchases)
  async checkStockAndBoq(companyId: string, id: string) {
    const sched = await this.getSchedule(companyId, id);
    const linkedMatIds = sched.items.map((i) => i.materialId).filter(Boolean) as string[];
    const balances = linkedMatIds.length
      ? await this.prisma.inventoryBalance.findMany({
          where: { companyId, materialId: { in: linkedMatIds } },
          include: { warehouse: { select: { id: true, name: true, siteId: true } } },
        })
      : [];

    const boqItems = sched.projectId
      ? await this.prisma.calculatorBoqItem.findMany({
          where: { boq: { companyId, projectId: sched.projectId } },
          select: { id: true, itemName: true, unit: true, quantity: true, materialId: true },
        })
      : [];

    const lines = sched.items.map((it) => {
      const matBals = it.materialId
        ? balances.filter(
            (b) => b.materialId === it.materialId && (!sched.siteId || !b.warehouse?.siteId || b.warehouse.siteId === sched.siteId),
          )
        : [];
      const availableQty = roundQty(
        matBals.reduce((s, b) => s + Math.max(0, Number(b.quantityOnHand || 0)), 0),
        3,
      );
      const matchingBoq = boqItems.find(
        (b) =>
          (it.boqItemRef && (b.id === it.boqItemRef || b.itemName === it.boqItemRef)) ||
          (it.materialId && b.materialId === it.materialId) ||
          b.itemName.toLowerCase().includes(it.materialName.toLowerCase()),
      );

      return {
        itemId: it.id,
        stageTitle: it.stageTitle,
        materialName: it.materialName,
        brandName: it.brandName || '-',
        linkedMaterialSku: it.material?.sku || null,
        availableStock: availableQty,
        uom: it.material?.uom || null,
        boqAlignedItem: matchingBoq ? `${matchingBoq.itemName} (${matchingBoq.quantity} ${matchingBoq.unit})` : null,
      };
    });

    return {
      scheduleId: sched.id,
      scheduleNumber: sched.scheduleNumber,
      note: 'Read-only specification vs stock & BOQ check. No inventory or accounting changes performed.',
      lines,
    };
  }
}
