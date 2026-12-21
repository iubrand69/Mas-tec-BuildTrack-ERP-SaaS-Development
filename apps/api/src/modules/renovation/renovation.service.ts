import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  IndustryType,
  ProjectCategory,
  ProjectStatus,
  RenovationScopeStatus,
  StockMovementType,
} from '@prisma/client';
import { calculateGstBreakdown, roundMoney } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { AccountingService } from '../accounting/accounting.service';

@Injectable()
export class RenovationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly accounting: AccountingService,
  ) {}

  async listRenovationProjects(companyId: string) {
    const projects = await this.prisma.project.findMany({
      where: { companyId, projectCategory: ProjectCategory.RENOVATION },
      include: {
        customer: true,
        sites: {
          include: { warehouse: { select: { id: true, code: true, name: true } } },
        },
        renovationScopes: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const projectIds = projects.map((p) => p.id);
    if (projectIds.length === 0) return [];

    const [materialMovements, wageRuns, purchaseOrders, invoices] = await Promise.all([
      this.prisma.stockMovement.groupBy({
        by: ['projectId'],
        where: {
          companyId,
          projectId: { in: projectIds },
          movementType: { in: [StockMovementType.CONSUMPTION, StockMovementType.WASTAGE] },
        },
        _sum: { totalCost: true },
      }),
      this.prisma.wagePeriodRun.groupBy({
        by: ['projectId'],
        where: {
          companyId,
          projectId: { in: projectIds },
          status: { in: ['APPROVED', 'POSTED'] },
        },
        _sum: { totalGross: true },
      }),
      this.prisma.purchaseOrder.groupBy({
        by: ['projectId'],
        where: {
          companyId,
          projectId: { in: projectIds },
          status: { not: 'CANCELLED' },
        },
        _sum: { grandTotal: true },
      }),
      this.prisma.serviceInvoice.groupBy({
        by: ['projectId'],
        where: {
          companyId,
          projectId: { in: projectIds },
        },
        _sum: { totalAmount: true, paidAmount: true },
      }),
    ]);

    const matMap = new Map(materialMovements.map((m) => [m.projectId, Number(m._sum.totalCost ?? 0)]));
    const labMap = new Map(wageRuns.map((w) => [w.projectId, Number(w._sum.totalGross ?? 0)]));
    const poMap = new Map(purchaseOrders.map((p) => [p.projectId, Number(p._sum.grandTotal ?? 0)]));
    const invMap = new Map(
      invoices.map((i) => [
        i.projectId,
        {
          billed: Number(i._sum.totalAmount ?? 0),
          collected: Number(i._sum.paidAmount ?? 0),
        },
      ]),
    );

    return projects.map((p) => {
      const estimatedScopeTotal = roundMoney(
        p.renovationScopes.reduce((s, item) => s + Number(item.estimatedAmount), 0),
      );
      const actualMaterialCost = roundMoney(matMap.get(p.id) ?? 0);
      const actualLabourCost = roundMoney(labMap.get(p.id) ?? 0);
      const actualTotalCost = roundMoney(actualMaterialCost + actualLabourCost);
      const poCommitted = roundMoney(poMap.get(p.id) ?? 0);
      const billing = invMap.get(p.id) ?? { billed: 0, collected: 0 };

      return {
        ...p,
        costSummary: {
          estimatedScopeTotal,
          actualMaterialCost,
          actualLabourCost,
          actualTotalCost,
          poCommitted,
          billedAmount: roundMoney(billing.billed),
          collectedAmount: roundMoney(billing.collected),
        },
      };
    });
  }

  async createRenovationProject(
    companyId: string,
    actorUserId: string,
    dto: {
      code: string;
      name: string;
      customerId: string;
      industryType?: IndustryType;
      contractValue?: number;
      budgetAmount?: number;
      siteAddress?: string;
      siteCity?: string;
      description?: string;
    },
  ) {
    const cleanCode = dto.code.trim().toUpperCase();
    const existing = await this.prisma.project.findUnique({
      where: { companyId_code: { companyId, code: cleanCode } },
    });
    if (existing) {
      throw new ConflictException(`Project code ${cleanCode} already exists`);
    }

    const customer = await this.prisma.customer.findFirst({
      where: { id: dto.customerId, companyId },
    });
    if (!customer) {
      throw new NotFoundException('Customer not found in company');
    }

    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      include: { plan: true, _count: { select: { projects: true } } },
    });
    if (company?.plan && company._count.projects >= company.plan.maxProjects) {
      throw new BadRequestException(
        `Plan limit reached: max ${company.plan.maxProjects} projects allowed`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: {
          companyId,
          code: cleanCode,
          name: dto.name.trim(),
          projectCategory: ProjectCategory.RENOVATION,
          industryType: dto.industryType ?? IndustryType.INTERIOR,
          status: ProjectStatus.ACTIVE,
          customerId: customer.id,
          clientName: customer.name,
          contractValue: dto.contractValue ?? 0,
          budgetAmount: dto.budgetAmount ?? 0,
          description: dto.description?.trim() || null,
        },
      });

      // Provision a default Site & Site Store so Procurement, Inventory, and Labour work seamlessly
      const siteCode = `REN-${cleanCode}`.slice(0, 24);
      const site = await tx.site.create({
        data: {
          companyId,
          projectId: project.id,
          code: siteCode,
          name: `${project.name} Site`,
          address: dto.siteAddress?.trim() || customer.address || null,
          city: dto.siteCity?.trim() || customer.city || null,
          stateCode: customer.stateCode || '27',
        },
      });

      const warehouse = await tx.warehouse.create({
        data: {
          companyId,
          code: `SW-${siteCode}`,
          name: `${site.name} Store`,
          type: 'SITE',
          siteId: site.id,
          address: site.address,
        },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'Project',
          entityId: project.id,
          action: 'RENOVATION_CREATED',
          afterData: { project, siteId: site.id, warehouseId: warehouse.id },
        },
        tx,
      );

      return { ...project, customer, sites: [{ ...site, warehouse }] };
    });
  }

  async addScopeItem(
    companyId: string,
    actorUserId: string,
    projectId: string,
    dto: {
      siteId?: string;
      areaZone: string;
      workCategory: string;
      description: string;
      uom?: string;
      estimatedQty: number;
      estimatedRate: number;
    },
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, companyId, projectCategory: ProjectCategory.RENOVATION },
    });
    if (!project) {
      throw new NotFoundException('Renovation project not found');
    }
    if (dto.estimatedQty <= 0 || dto.estimatedRate < 0) {
      throw new BadRequestException('Quantity must be positive and rate non-negative');
    }

    const estimatedAmount = roundMoney(dto.estimatedQty * dto.estimatedRate);
    const scope = await this.prisma.renovationScopeItem.create({
      data: {
        companyId,
        projectId: project.id,
        siteId: dto.siteId || null,
        areaZone: dto.areaZone.trim(),
        workCategory: dto.workCategory.trim().toUpperCase(),
        description: dto.description.trim(),
        uom: dto.uom?.trim().toUpperCase() || 'SQFT',
        estimatedQty: dto.estimatedQty,
        estimatedRate: dto.estimatedRate,
        estimatedAmount,
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'RenovationScopeItem',
      entityId: scope.id,
      action: 'CREATED',
      afterData: scope,
    });
    return scope;
  }

  async updateScopeStatus(
    companyId: string,
    actorUserId: string,
    scopeId: string,
    status: RenovationScopeStatus,
  ) {
    const existing = await this.prisma.renovationScopeItem.findFirst({
      where: { id: scopeId, companyId },
    });
    if (!existing) {
      throw new NotFoundException('Renovation scope item not found');
    }
    const updated = await this.prisma.renovationScopeItem.update({
      where: { id: existing.id },
      data: { status },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'RenovationScopeItem',
      entityId: existing.id,
      action: 'STATUS_UPDATED',
      beforeData: { status: existing.status },
      afterData: { status: updated.status },
    });
    return updated;
  }

  async issueRenovationInvoice(
    companyId: string,
    actorUserId: string,
    projectId: string,
    dto: { amount: number; gstRate?: number; invoiceDate: string; notes?: string },
  ) {
    if (dto.amount <= 0) {
      throw new BadRequestException('Invoice amount must be positive');
    }

    return this.prisma.$transaction(async (tx) => {
      const [project, company] = await Promise.all([
        tx.project.findFirst({
          where: { id: projectId, companyId, projectCategory: ProjectCategory.RENOVATION },
          include: { customer: true },
        }),
        tx.company.findUnique({ where: { id: companyId } }),
      ]);
      if (!project || !company) {
        throw new NotFoundException('Renovation project not found');
      }
      if (!project.customerId || !project.customer) {
        throw new BadRequestException('Renovation project must be linked to a Customer to raise an invoice');
      }

      const gst = calculateGstBreakdown(
        dto.amount,
        dto.gstRate ?? 18,
        company.stateCode,
        project.customer.stateCode,
      );
      const count = await tx.serviceInvoice.count({ where: { companyId } });
      const invoiceNumber = `INV-${String(count + 1).padStart(5, '0')}`;
      const invDate = new Date(`${dto.invoiceDate.slice(0, 10)}T00:00:00.000Z`);

      const invoice = await tx.serviceInvoice.create({
        data: {
          companyId,
          invoiceNumber,
          customerId: project.customer.id,
          projectId: project.id,
          invoiceDate: invDate,
          subtotal: gst.taxableAmount,
          cgstAmount: gst.cgstAmount,
          sgstAmount: gst.sgstAmount,
          igstAmount: gst.igstAmount,
          totalAmount: gst.totalAmount,
          notes: dto.notes?.trim() || `Renovation billing for ${project.code}`,
          createdById: actorUserId,
        },
      });

      const journal = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: invDate,
          projectId: project.id,
          sourceType: 'RENOVATION_INVOICE',
          sourceId: invoice.id,
          narration: `Renovation Invoice ${invoiceNumber} (${project.code})`,
          createdById: actorUserId,
          lines: [
            { accountCode: '1300', debit: gst.totalAmount, credit: 0 },
            { accountCode: '4003', debit: 0, credit: gst.taxableAmount },
            { accountCode: '2201', debit: 0, credit: gst.cgstAmount },
            { accountCode: '2202', debit: 0, credit: gst.sgstAmount },
            { accountCode: '2203', debit: 0, credit: gst.igstAmount },
          ],
        },
        tx,
      );

      const finalized = await tx.serviceInvoice.update({
        where: { id: invoice.id },
        data: { journalEntryId: journal.id },
        include: { customer: true, project: true },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'ServiceInvoice',
          entityId: invoice.id,
          action: 'RENOVATION_INVOICED',
          afterData: finalized,
        },
        tx,
      );

      return finalized;
    });
  }
}
