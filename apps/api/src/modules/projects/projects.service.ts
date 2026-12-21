import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { IndustryType, ProjectStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';

@Injectable()
export class ProjectsService {
  private readonly logger = new Logger(ProjectsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async safeDashboardQuery<T>(
    label: string,
    fallback: T,
    warnings: string[],
    fn: () => Promise<T>,
  ): Promise<T> {
    try {
      return await fn();
    } catch (err: any) {
      const code = err?.code ? `${err.code}: ` : '';
      this.logger.error(
        `[Dashboard:${label}] ${code}${err?.message || String(err)}`,
        err?.stack,
      );
      warnings.push(`${label} (${err?.code || 'QUERY_ERROR'})`);
      return fallback;
    }
  }

  async getDashboardSummary(companyId: string) {
    if (!companyId) {
      throw new ForbiddenException('Tenant company context is required');
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayDate = new Date(`${todayStr}T00:00:00.000Z`);
    const warnings: string[] = [];

    const [
      projectsRaw,
      siteCount,
      activeLabourCount,
      todayAttendanceCount,
      pendingPrsRaw,
      openPosRaw,
    ] = await Promise.all([
      this.safeDashboardQuery('projects', [], warnings, () =>
        this.prisma.project.findMany({
          where: { companyId },
          include: {
            customer: { select: { id: true, name: true, phone: true } },
            sites: {
              include: {
                warehouse: { select: { id: true, code: true, name: true } },
                siteManager: { select: { id: true, fullName: true } },
              },
              orderBy: { createdAt: 'asc' },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
      ),
      this.safeDashboardQuery('sites', 0, warnings, () =>
        this.prisma.site.count({ where: { companyId, isActive: true } }),
      ),
      this.safeDashboardQuery('labourCount', 0, warnings, () =>
        this.prisma.labourWorker.count({ where: { companyId, isActive: true } }),
      ),
      this.safeDashboardQuery('todayAttendance', 0, warnings, () =>
        this.prisma.labourAttendance.count({
          where: { companyId, attendanceDate: todayDate, status: { not: 'ABSENT' } },
        }),
      ),
      this.safeDashboardQuery('pendingPRs', [], warnings, () =>
        this.prisma.purchaseRequisition.findMany({
          where: { companyId, status: { in: ['DRAFT', 'SUBMITTED', 'APPROVED'] } },
          include: {
            project: { select: { code: true, name: true } },
            site: { select: { code: true, name: true } },
            items: { select: { id: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
      ),
      this.safeDashboardQuery('openPOs', [], warnings, () =>
        this.prisma.purchaseOrder.findMany({
          where: { companyId, status: { in: ['DRAFT', 'APPROVED', 'PARTIALLY_RECEIVED'] } },
          include: {
            supplier: { select: { name: true, code: true } },
            project: { select: { code: true, name: true } },
            site: { select: { code: true, name: true } },
          },
          orderBy: { orderDate: 'desc' },
        }),
      ),
    ]);

    const [
      warehouses,
      balances,
      recentJournals,
      customersRaw,
      openServiceBookingsRaw,
    ] = await Promise.all([
      this.safeDashboardQuery('warehouses', 0, warnings, () =>
        this.prisma.warehouse.count({ where: { companyId, isActive: true } }),
      ),
      this.safeDashboardQuery('inventoryBalances', [], warnings, () =>
        this.prisma.inventoryBalance.findMany({
          where: { companyId },
          include: {
            material: true,
            warehouse: { select: { id: true, code: true, name: true, type: true, siteId: true } },
          },
        }),
      ),
      this.safeDashboardQuery('recentJournals', [], warnings, () =>
        this.prisma.journalEntry.findMany({
          where: { companyId },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
      ),
      this.safeDashboardQuery('customers', [], warnings, () =>
        this.prisma.customer.findMany({
          where: { companyId, isActive: true },
          select: { id: true, code: true, name: true, customerType: true, phone: true, city: true },
          orderBy: { createdAt: 'desc' },
        }),
      ),
      this.safeDashboardQuery('serviceBookings', [], warnings, () =>
        this.prisma.serviceBooking.findMany({
          where: { companyId, status: { in: ['BOOKED', 'ASSIGNED', 'IN_PROGRESS'] } },
          include: {
            customer: { select: { name: true, phone: true } },
            technician: { select: { fullName: true, code: true } },
          },
          orderBy: { scheduledAt: 'asc' },
        }),
      ),
    ]);

    const [
      activeAmcsRaw,
      activeWarrantiesRaw,
      serviceInvoices,
      activeWorkersRaw,
      cashBankLines,
    ] = await Promise.all([
      this.safeDashboardQuery('amcContracts', [], warnings, () =>
        this.prisma.amcContract.findMany({
          where: { companyId, status: 'ACTIVE' },
          include: { customer: { select: { name: true } } },
          orderBy: { endDate: 'asc' },
        }),
      ),
      this.safeDashboardQuery('warrantyRecords', [], warnings, () =>
        this.prisma.warrantyRecord.findMany({
          where: { companyId, status: 'ACTIVE' },
          include: { customer: { select: { name: true } } },
          orderBy: { endDate: 'asc' },
        }),
      ),
      this.safeDashboardQuery('serviceInvoices', [], warnings, () =>
        this.prisma.serviceInvoice.findMany({
          where: { companyId, status: { not: 'CANCELLED' } },
          include: {
            customer: { select: { name: true, phone: true } },
            booking: { select: { bookingNumber: true, title: true } },
            amcContract: { select: { contractNumber: true, title: true } },
            project: { select: { code: true, name: true } },
          },
          orderBy: { invoiceDate: 'desc' },
        }),
      ),
      this.safeDashboardQuery('activeWorkers', [], warnings, () =>
        this.prisma.labourWorker.findMany({
          where: { companyId, isActive: true },
          include: {
            contractor: { select: { id: true, name: true } },
            attendances: {
              include: {
                project: { select: { id: true, code: true, name: true } },
                site: { select: { id: true, code: true, name: true, city: true } },
              },
              orderBy: [{ attendanceDate: 'desc' }, { createdAt: 'desc' }],
              take: 10,
            },
            measurements: {
              include: {
                project: { select: { id: true, code: true, name: true } },
                site: { select: { id: true, code: true, name: true, city: true } },
              },
              orderBy: [{ workDate: 'desc' }, { createdAt: 'desc' }],
              take: 3,
            },
          },
          orderBy: { fullName: 'asc' },
        }),
      ),
      this.safeDashboardQuery('cashBankLines', [], warnings, () =>
        this.prisma.journalLine.findMany({
          where: {
            journalEntry: { companyId },
            account: { code: { in: ['1001', '1002'] } },
          },
          include: {
            account: { select: { code: true, name: true } },
            project: { select: { id: true, code: true, name: true } },
            site: { select: { id: true, code: true, name: true } },
            journalEntry: {
              select: {
                id: true,
                entryNumber: true,
                entryDate: true,
                sourceType: true,
                narration: true,
                projectId: true,
                siteId: true,
                project: { select: { id: true, code: true, name: true } },
                site: { select: { id: true, code: true, name: true } },
              },
            },
          },
          orderBy: { journalEntry: { createdAt: 'desc' } },
        }),
      ),
    ]);

    const projectCount = projectsRaw.length;
    const renovationProjects = projectsRaw.filter((p) => p.projectCategory === 'RENOVATION');
    const renovationProjectCount = renovationProjects.length;
    const pendingPrCount = pendingPrsRaw.length;
    const openPoCount = openPosRaw.length;
    const customerCount = customersRaw.length;
    const openServiceBookingsCount = openServiceBookingsRaw.length;
    const activeAmcCount = activeAmcsRaw.length;
    const activeWarrantyCount = activeWarrantiesRaw.length;

    const projectsDetails = projectsRaw.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      projectCategory: p.projectCategory,
      industryType: p.industryType,
      status: p.status,
      progressPercent: p.progressPercent,
      customerId: p.customerId || null,
      customerName: p.customer?.name || p.clientName || '—',
      contractValue: Number(p.contractValue),
      budgetAmount: Number(p.budgetAmount),
      sites: p.sites.map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        city: s.city,
        warehouseCode: s.warehouse?.code || null,
        managerName: s.siteManager?.fullName || null,
      })),
    }));

    const inventoryDetails = balances.map((b) => {
      const qty = Number(b.quantityOnHand);
      const avg = Number(b.averageCost);
      const reorder = Number(b.material.reorderLevel);
      return {
        id: b.id,
        warehouseId: b.warehouseId,
        warehouseCode: b.warehouse.code,
        warehouseName: b.warehouse.name,
        warehouseType: b.warehouse.type,
        siteId: b.warehouse.siteId,
        materialId: b.materialId,
        materialSku: b.material.sku,
        materialName: b.material.name,
        category: b.material.category,
        uom: b.material.uom,
        quantityOnHand: qty,
        averageCost: avg,
        stockValue: Math.round(qty * avg * 100) / 100,
        reorderLevel: reorder,
        isLowStock: qty <= reorder,
      };
    });

    const receivablesDetails = serviceInvoices
      .map((inv) => {
        const total = Number(inv.totalAmount);
        const paid = Number(inv.paidAmount);
        const outstanding = Math.round((total - paid) * 100) / 100;
        return {
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          invoiceDate: inv.invoiceDate.toISOString().slice(0, 10),
          customerName: inv.customer?.name || '—',
          customerPhone: inv.customer?.phone || null,
          sourceLabel:
            inv.booking?.bookingNumber ||
            inv.amcContract?.contractNumber ||
            inv.project?.code ||
            'Service',
          status: inv.status,
          totalAmount: total,
          paidAmount: paid,
          outstanding,
        };
      })
      .filter((r) => r.outstanding > 0);

    const totalInventoryValue = balances.reduce(
      (sum, b) => sum + Number(b.quantityOnHand) * Number(b.averageCost),
      0,
    );
    const lowStockAlerts = balances.filter(
      (b) => Number(b.quantityOnHand) <= Number(b.material.reorderLevel),
    ).length;
    const serviceReceivables = serviceInvoices.reduce(
      (sum, inv) => sum + (Number(inv.totalAmount) - Number(inv.paidAmount)),
      0,
    );

    const workforceDetails = activeWorkersRaw.map((w) => {
      const todayAtt = w.attendances.find(
        (a) => a.attendanceDate.toISOString().slice(0, 10) === todayStr && a.status !== 'ABSENT',
      );
      const latestPresentAtt =
        todayAtt || w.attendances.find((a) => a.status !== 'ABSENT') || null;
      const latestAnyAtt = w.attendances[0] || null;
      const latestMeas = w.measurements[0] || null;
      const siteRef = latestPresentAtt || latestMeas || latestAnyAtt;

      return {
        id: w.id,
        code: w.code,
        fullName: w.fullName,
        phone: w.phone,
        trade: w.trade,
        wageModel: w.wageModel,
        baseRate: Number(w.baseRate),
        contractorName: w.contractor?.name || 'Direct / Company Roll',
        isPresentToday: Boolean(todayAtt),
        todayStatus:
          w.attendances.find((a) => a.attendanceDate.toISOString().slice(0, 10) === todayStr)
            ?.status || 'NOT_MARKED',
        siteId: siteRef?.site?.id || null,
        siteCode: siteRef?.site?.code || 'UNASSIGNED',
        siteName: siteRef?.site?.name || 'Not Assigned to Any Site Yet',
        siteCity: siteRef?.site?.city || null,
        projectId: siteRef?.project?.id || null,
        projectCode: siteRef?.project?.code || null,
        projectName: siteRef?.project?.name || null,
        lastActiveDate: latestPresentAtt
          ? latestPresentAtt.attendanceDate.toISOString().slice(0, 10)
          : latestMeas
            ? latestMeas.workDate.toISOString().slice(0, 10)
            : null,
      };
    });

    const siteGroupMap = new Map<
      string,
      {
        siteId: string | null;
        siteCode: string;
        siteName: string;
        siteCity: string | null;
        projectCode: string | null;
        projectName: string | null;
        presentTodayCount: number;
        workers: typeof workforceDetails;
      }
    >();
    for (const wd of workforceDetails) {
      const key = wd.siteId || '__UNASSIGNED__';
      const existing = siteGroupMap.get(key) || {
        siteId: wd.siteId,
        siteCode: wd.siteCode,
        siteName: wd.siteName,
        siteCity: wd.siteCity,
        projectCode: wd.projectCode,
        projectName: wd.projectName,
        presentTodayCount: 0,
        workers: [],
      };
      if (wd.isPresentToday) existing.presentTodayCount += 1;
      existing.workers.push(wd);
      siteGroupMap.set(key, existing);
    }

    const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

    let cashBalance = 0;
    let bankBalance = 0;
    let totalReceived = 0;
    let supplierPaid = 0;
    let manpowerPaid = 0;
    let otherPaid = 0;

    const cashSiteMap = new Map<
      string,
      {
        key: string;
        siteId: string | null;
        projectId: string | null;
        label: string;
        projectName: string;
        received: number;
        supplierPaid: number;
        manpowerPaid: number;
        otherPaid: number;
        netInHand: number;
      }
    >();

    for (const l of cashBankLines) {
      const debit = Number(l.debit || 0);
      const credit = Number(l.credit || 0);
      const src = l.journalEntry.sourceType || '';
      if (l.account.code === '1001') cashBalance += debit - credit;
      else bankBalance += debit - credit;

      totalReceived += debit;
      if (src === 'MATERIAL_PURCHASE' || src === 'SUPPLIER_PAYMENT') {
        supplierPaid += credit;
      } else if (
        src === 'LABOUR_PAYMENT' ||
        src === 'LABOUR_ADVANCE' ||
        src === 'TECHNICIAN_PAYOUT'
      ) {
        manpowerPaid += credit;
      } else {
        otherPaid += credit;
      }

      const siteObj = l.site || l.journalEntry.site;
      const projObj = l.project || l.journalEntry.project;
      const sId = l.siteId || l.journalEntry.siteId || null;
      const pId = l.projectId || l.journalEntry.projectId || null;
      const key = sId || (pId ? `PRJ::${pId}` : 'GENERAL');
      const label = siteObj
        ? `${siteObj.code} — ${siteObj.name}`
        : projObj
          ? `${projObj.code} — ${projObj.name}`
          : 'General / Company';

      const cur = cashSiteMap.get(key) || {
        key,
        siteId: sId,
        projectId: pId,
        label,
        projectName: projObj?.name || '',
        received: 0,
        supplierPaid: 0,
        manpowerPaid: 0,
        otherPaid: 0,
        netInHand: 0,
      };
      cur.received = round2(cur.received + debit);
      if (src === 'MATERIAL_PURCHASE' || src === 'SUPPLIER_PAYMENT') {
        cur.supplierPaid = round2(cur.supplierPaid + credit);
      } else if (
        src === 'LABOUR_PAYMENT' ||
        src === 'LABOUR_ADVANCE' ||
        src === 'TECHNICIAN_PAYOUT'
      ) {
        cur.manpowerPaid = round2(cur.manpowerPaid + credit);
      } else {
        cur.otherPaid = round2(cur.otherPaid + credit);
      }
      cur.netInHand = round2(cur.received - cur.supplierPaid - cur.manpowerPaid - cur.otherPaid);
      cashSiteMap.set(key, cur);
    }

    const totalPaidOut = round2(supplierPaid + manpowerPaid + otherPaid);
    const inHandSummary = {
      totalInHand: round2(cashBalance + bankBalance),
      cashBalance: round2(cashBalance),
      bankBalance: round2(bankBalance),
      totalReceived: round2(totalReceived),
      supplierPaid: round2(supplierPaid),
      manpowerPaid: round2(manpowerPaid),
      otherPaid: round2(otherPaid),
      totalPaidOut,
      bySite: Array.from(cashSiteMap.values()),
      recentMovements: cashBankLines.slice(0, 25).map((l) => {
        const siteObj = l.site || l.journalEntry.site;
        const projObj = l.project || l.journalEntry.project;
        return {
          id: l.id,
          date: l.journalEntry.entryDate.toISOString().slice(0, 10),
          entryNumber: l.journalEntry.entryNumber,
          accountCode: l.account.code,
          modeLabel: l.account.code === '1001' ? 'CASH' : 'BANK / UPI',
          sourceType: l.journalEntry.sourceType,
          siteLabel: siteObj
            ? `${siteObj.code} — ${siteObj.name}`
            : projObj
              ? `${projObj.code} — ${projObj.name}`
              : 'General',
          narration: l.journalEntry.narration,
          inAmount: Number(l.debit || 0),
          outAmount: Number(l.credit || 0),
        };
      }),
    };

    return {
      warnings,
      projectCount,
      renovationProjectCount,
      siteCount,
      activeLabourCount,
      todayAttendanceCount,
      pendingPrCount,
      openPoCount,
      warehouses,
      totalInventoryValue: Math.round(totalInventoryValue * 100) / 100,
      lowStockAlerts,
      customerCount,
      openServiceBookingsCount,
      activeAmcCount,
      activeWarrantyCount,
      serviceReceivables: Math.round(serviceReceivables * 100) / 100,
      inHandSummary,
      recentJournals,
      workforceDetails,
      workforceBySite: Array.from(siteGroupMap.values()),
      projectsDetails,
      procurementDetails: {
        pendingPrs: pendingPrsRaw.map((pr) => ({
          id: pr.id,
          prNumber: pr.prNumber,
          requiredDate: pr.requiredDate.toISOString().slice(0, 10),
          status: pr.status,
          projectName: pr.project.name,
          siteName: pr.site?.name || 'Central',
          itemCount: pr.items.length,
        })),
        openPos: openPosRaw.map((po) => ({
          id: po.id,
          poNumber: po.poNumber,
          orderDate: po.orderDate.toISOString().slice(0, 10),
          status: po.status,
          supplierName: po.supplier.name,
          projectName: po.project.name,
          siteName: po.site?.name || 'Central Warehouse',
          grandTotal: Number(po.grandTotal),
        })),
      },
      inventoryDetails,
      renovationDetails: {
        projects: projectsDetails.filter((p) => p.projectCategory === 'RENOVATION'),
        customers: customersRaw,
      },
      handymanJobsDetails: openServiceBookingsRaw.map((b) => ({
        id: b.id,
        bookingNumber: b.bookingNumber,
        jobCode: b.jobCode,
        title: b.title,
        serviceCategory: b.serviceCategory,
        status: b.status,
        priority: b.priority,
        scheduledAt: b.scheduledAt.toISOString().slice(0, 10),
        customerName: b.customer.name,
        technicianName: b.technician?.fullName || 'Unassigned',
        serviceAddress: b.serviceAddress,
      })),
      amcWarrantyDetails: {
        amcContracts: activeAmcsRaw.map((a) => ({
          id: a.id,
          contractNumber: a.contractNumber,
          title: a.title,
          customerName: a.customer.name,
          endDate: a.endDate.toISOString().slice(0, 10),
          contractValue: Number(a.contractValue),
          usedVisits: a.usedVisits,
          includedVisits: a.includedVisits,
        })),
        warranties: activeWarrantiesRaw.map((w) => ({
          id: w.id,
          warrantyNumber: w.warrantyNumber,
          itemCovered: w.itemOrWorkDescription,
          customerName: w.customer.name,
          endDate: w.endDate.toISOString().slice(0, 10),
          warrantyType: w.warrantyType,
        })),
      },
      receivablesDetails,
    };
  }

  async listProjects(companyId: string) {
    return this.prisma.project.findMany({
      where: { companyId },
      include: {
        customer: { select: { id: true, code: true, name: true } },
        sites: {
          include: {
            warehouse: { select: { id: true, code: true, name: true } },
            siteManager: { select: { id: true, fullName: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
        _count: {
          select: { sites: true, purchaseOrders: true, labourAttendances: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createProject(
    companyId: string,
    actorUserId: string,
    dto: {
      code: string;
      name: string;
      industryType?: IndustryType;
      status?: ProjectStatus;
      progressPercent?: number;
      customerId?: string;
      clientName?: string;
      contractValue?: number;
      budgetAmount?: number;
      startDate?: string;
      expectedEndDate?: string;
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

    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      include: { plan: true, _count: { select: { projects: true } } },
    });
    if (company?.plan && company._count.projects >= company.plan.maxProjects) {
      throw new BadRequestException(
        `Plan limit reached: max ${company.plan.maxProjects} projects allowed`,
      );
    }

    const resolvedCustomerId = dto.customerId || null;
    let resolvedCustomerName: string | null = null;
    if (resolvedCustomerId) {
      const cust = await this.prisma.customer.findFirst({
        where: { id: resolvedCustomerId, companyId },
      });
      if (!cust) throw new NotFoundException('Customer not found in company');
      resolvedCustomerName = cust.name;
    }

    const rawProgress =
      dto.progressPercent !== undefined
        ? Math.min(100, Math.max(0, Math.round(dto.progressPercent / 10) * 10))
        : dto.status === ProjectStatus.COMPLETED
          ? 100
          : 0;
    const nextStatus =
      rawProgress >= 100
        ? ProjectStatus.COMPLETED
        : (dto.status ?? ProjectStatus.ACTIVE);

    const project = await this.prisma.project.create({
      data: {
        companyId,
        code: cleanCode,
        name: dto.name.trim(),
        industryType: dto.industryType ?? IndustryType.RESIDENTIAL,
        status: nextStatus,
        progressPercent: rawProgress,
        customerId: resolvedCustomerId,
        clientName: dto.clientName?.trim() || resolvedCustomerName || null,
        contractValue: dto.contractValue ?? 0,
        budgetAmount: dto.budgetAmount ?? 0,
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        expectedEndDate: dto.expectedEndDate ? new Date(dto.expectedEndDate) : null,
        description: dto.description?.trim() || null,
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Project',
      entityId: project.id,
      action: 'CREATED',
      afterData: project,
    });

    return project;
  }

  async updateProject(
    companyId: string,
    actorUserId: string,
    projectId: string,
    dto: Partial<{
      name: string;
      industryType: IndustryType;
      status: ProjectStatus;
      progressPercent: number;
      customerId: string;
      clientName: string;
      contractValue: number;
      budgetAmount: number;
      startDate: string;
      expectedEndDate: string;
      description: string;
    }>,
  ) {
    const existing = await this.prisma.project.findFirst({
      where: { id: projectId, companyId },
    });
    if (!existing) {
      throw new NotFoundException('Project not found');
    }

    let syncedCustomerName: string | undefined;
    if (dto.customerId) {
      const cust = await this.prisma.customer.findFirst({
        where: { id: dto.customerId, companyId },
      });
      if (!cust) throw new NotFoundException('Customer not found in company');
      syncedCustomerName = cust.name;
    }

    let nextProgress =
      dto.progressPercent !== undefined
        ? Math.min(100, Math.max(0, Math.round(dto.progressPercent / 10) * 10))
        : existing.progressPercent;
    let nextStatus = dto.status ?? existing.status;

    if (dto.progressPercent !== undefined) {
      if (nextProgress >= 100) {
        nextProgress = 100;
        nextStatus = ProjectStatus.COMPLETED;
      } else if (existing.status === ProjectStatus.COMPLETED && !dto.status) {
        nextStatus = ProjectStatus.ACTIVE;
      }
    } else if (dto.status === ProjectStatus.COMPLETED) {
      nextProgress = 100;
    }

    const updated = await this.prisma.project.update({
      where: { id: existing.id },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.industryType ? { industryType: dto.industryType } : {}),
        status: nextStatus,
        progressPercent: nextProgress,
        ...(dto.customerId !== undefined ? { customerId: dto.customerId || null } : {}),
        ...(dto.clientName !== undefined
          ? { clientName: dto.clientName?.trim() || syncedCustomerName || null }
          : syncedCustomerName
            ? { clientName: syncedCustomerName }
            : {}),
        ...(dto.contractValue !== undefined ? { contractValue: dto.contractValue } : {}),
        ...(dto.budgetAmount !== undefined ? { budgetAmount: dto.budgetAmount } : {}),
        ...(dto.startDate !== undefined ? { startDate: dto.startDate ? new Date(dto.startDate) : null } : {}),
        ...(dto.expectedEndDate !== undefined
          ? { expectedEndDate: dto.expectedEndDate ? new Date(dto.expectedEndDate) : null }
          : {}),
        ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Project',
      entityId: existing.id,
      action: 'UPDATED',
      beforeData: existing,
      afterData: updated,
    });

    return updated;
  }

  async listSites(companyId: string, projectId?: string) {
    return this.prisma.site.findMany({
      where: {
        companyId,
        ...(projectId ? { projectId } : {}),
      },
      include: {
        project: { select: { id: true, code: true, name: true } },
        warehouse: { select: { id: true, code: true, name: true, type: true } },
        siteManager: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createSite(
    companyId: string,
    actorUserId: string,
    dto: {
      projectId: string;
      code: string;
      name: string;
      address?: string;
      city?: string;
      stateCode?: string;
      siteManagerId?: string;
    },
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: dto.projectId, companyId },
    });
    if (!project) {
      throw new NotFoundException('Project not found in company');
    }

    const cleanCode = dto.code.trim().toUpperCase();
    const existingSite = await this.prisma.site.findUnique({
      where: { companyId_code: { companyId, code: cleanCode } },
    });
    if (existingSite) {
      throw new ConflictException(`Site code ${cleanCode} already exists`);
    }

    if (dto.siteManagerId) {
      const mgr = await this.prisma.user.findFirst({
        where: { id: dto.siteManagerId, companyId },
      });
      if (!mgr) {
        throw new NotFoundException('Site manager user not found in company');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const site = await tx.site.create({
        data: {
          companyId,
          projectId: project.id,
          code: cleanCode,
          name: dto.name.trim(),
          address: dto.address?.trim() || null,
          city: dto.city?.trim() || null,
          stateCode: dto.stateCode?.trim() || '27',
          siteManagerId: dto.siteManagerId || null,
        },
      });

      // Every site gets an active Site Store Warehouse for site-wise inventory & direct-to-site POs
      const warehouse = await tx.warehouse.create({
        data: {
          companyId,
          code: `SW-${cleanCode}`,
          name: `${site.name} Site Store`,
          type: 'SITE',
          siteId: site.id,
          address: site.address,
        },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'Site',
          entityId: site.id,
          action: 'CREATED',
          afterData: { site, warehouseId: warehouse.id },
        },
        tx,
      );

      return { ...site, warehouse };
    });
  }

  async updateSite(
    companyId: string,
    actorUserId: string,
    siteId: string,
    dto: Partial<{
      name: string;
      address: string;
      city: string;
      stateCode: string;
      siteManagerId: string;
    }>,
  ) {
    const existing = await this.prisma.site.findFirst({
      where: { id: siteId, companyId },
    });
    if (!existing) {
      throw new NotFoundException('Site not found in company');
    }
    if (dto.siteManagerId) {
      const mgr = await this.prisma.user.findFirst({
        where: { id: dto.siteManagerId, companyId },
      });
      if (!mgr) throw new NotFoundException('Site manager user not found in company');
    }
    const updated = await this.prisma.site.update({
      where: { id: existing.id },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.address !== undefined ? { address: dto.address?.trim() || null } : {}),
        ...(dto.city !== undefined ? { city: dto.city?.trim() || null } : {}),
        ...(dto.stateCode !== undefined ? { stateCode: dto.stateCode?.trim() || '27' } : {}),
        ...(dto.siteManagerId !== undefined ? { siteManagerId: dto.siteManagerId || null } : {}),
      },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Site',
      entityId: existing.id,
      action: 'UPDATED',
      beforeData: existing,
      afterData: updated,
    });
    return updated;
  }
}
