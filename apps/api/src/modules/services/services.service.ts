import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AmcBillingFrequency,
  AmcStatus,
  PaymentMode,
  ServiceBookingStatus,
  StockMovementType,
  TechnicianEarningStatus,
  TechnicianPayoutModel,
  WarrantyStatus,
  WarrantyType,
} from '@prisma/client';
import { calculateGstBreakdown, roundMoney } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { AccountingService } from '../accounting/accounting.service';
import { InventoryService } from '../inventory/inventory.service';
import { QueueService } from '../../common/queue/queue.service';

@Injectable()
export class ServicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly accounting: AccountingService,
    private readonly inventory: InventoryService,
    private readonly queue: QueueService,
  ) {}

  // --- Service Catalog ---
  async listCatalog(companyId: string) {
    return this.prisma.serviceCatalogItem.findMany({
      where: { companyId },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  async createCatalogItem(
    companyId: string,
    actorUserId: string,
    dto: {
      code: string;
      name: string;
      category: string;
      baseFee: number;
      gstRate?: number;
      estimatedMinutes?: number;
    },
  ) {
    const cleanCode = dto.code.trim().toUpperCase();
    const exists = await this.prisma.serviceCatalogItem.findUnique({
      where: { companyId_code: { companyId, code: cleanCode } },
    });
    if (exists) {
      throw new ConflictException(`Service code ${cleanCode} already exists`);
    }
    const item = await this.prisma.serviceCatalogItem.create({
      data: {
        companyId,
        code: cleanCode,
        name: dto.name.trim(),
        category: dto.category.trim().toUpperCase(),
        baseFee: dto.baseFee,
        gstRate: dto.gstRate ?? 18,
        estimatedMinutes: dto.estimatedMinutes ?? 60,
      },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ServiceCatalogItem',
      entityId: item.id,
      action: 'CREATED',
      afterData: item,
    });
    return item;
  }

  async updateCatalogItem(
    companyId: string,
    actorUserId: string,
    itemId: string,
    dto: Partial<{
      name: string;
      category: string;
      baseFee: number;
      gstRate: number;
      isActive: boolean;
    }>,
  ) {
    const existing = await this.prisma.serviceCatalogItem.findFirst({
      where: { id: itemId, companyId },
    });
    if (!existing) throw new NotFoundException('Service catalog item not found');
    const updated = await this.prisma.serviceCatalogItem.update({
      where: { id: existing.id },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.category ? { category: dto.category.trim().toUpperCase() } : {}),
        ...(dto.baseFee !== undefined ? { baseFee: dto.baseFee } : {}),
        ...(dto.gstRate !== undefined ? { gstRate: dto.gstRate } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ServiceCatalogItem',
      entityId: existing.id,
      action: 'UPDATED',
      beforeData: existing,
      afterData: updated,
    });
    return updated;
  }

  // --- Technicians ---
  async listTechnicians(companyId: string) {
    const techs = await this.prisma.technician.findMany({
      where: { companyId },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        labourWorker: { select: { id: true, code: true, fullName: true } },
        _count: { select: { bookings: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const earnings = await this.prisma.technicianEarning.groupBy({
      by: ['technicianId', 'status'],
      where: { companyId },
      _sum: { earningAmount: true },
    });

    const summaryMap = new Map<string, { accrued: number; paid: number }>();
    for (const row of earnings) {
      const curr = summaryMap.get(row.technicianId) ?? { accrued: 0, paid: 0 };
      if (row.status === TechnicianEarningStatus.ACCRUED) {
        curr.accrued = roundMoney(curr.accrued + Number(row._sum.earningAmount ?? 0));
      } else {
        curr.paid = roundMoney(curr.paid + Number(row._sum.earningAmount ?? 0));
      }
      summaryMap.set(row.technicianId, curr);
    }

    return techs.map((t) => ({
      ...t,
      earningsSummary: summaryMap.get(t.id) ?? { accrued: 0, paid: 0 },
    }));
  }

  async createTechnician(
    companyId: string,
    actorUserId: string,
    dto: {
      code: string;
      fullName: string;
      phone?: string;
      specialty: string;
      serviceZone?: string;
      payoutModel?: TechnicianPayoutModel;
      baseRate?: number;
      commissionPercent?: number;
      userId?: string;
      labourWorkerId?: string;
    },
  ) {
    const cleanCode = dto.code.trim().toUpperCase();
    const exists = await this.prisma.technician.findUnique({
      where: { companyId_code: { companyId, code: cleanCode } },
    });
    if (exists) {
      throw new ConflictException(`Technician code ${cleanCode} already exists`);
    }
    if (dto.userId) {
      const u = await this.prisma.user.findFirst({ where: { id: dto.userId, companyId } });
      if (!u) throw new NotFoundException('Linked user not found in company');
    }
    if (dto.labourWorkerId) {
      const lw = await this.prisma.labourWorker.findFirst({
        where: { id: dto.labourWorkerId, companyId },
      });
      if (!lw) throw new NotFoundException('Linked labour worker not found in company');
    }

    const tech = await this.prisma.technician.create({
      data: {
        companyId,
        code: cleanCode,
        fullName: dto.fullName.trim(),
        phone: dto.phone?.trim() || null,
        specialty: dto.specialty.trim().toUpperCase(),
        serviceZone: dto.serviceZone?.trim() || null,
        payoutModel: dto.payoutModel ?? TechnicianPayoutModel.COMMISSION_PERCENT,
        baseRate: dto.baseRate ?? 0,
        commissionPercent: dto.commissionPercent ?? 50,
        userId: dto.userId || null,
        labourWorkerId: dto.labourWorkerId || null,
      },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Technician',
      entityId: tech.id,
      action: 'CREATED',
      afterData: tech,
    });
    return { ...tech, earningsSummary: { accrued: 0, paid: 0 } };
  }

  // --- Service Bookings & Job Assignment ---
  async listBookings(companyId: string) {
    return this.prisma.serviceBooking.findMany({
      where: { companyId },
      include: {
        customer: { select: { id: true, code: true, name: true, stateCode: true, phone: true, email: true, address: true, gstin: true } },
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
        serviceItem: true,
        technician: { select: { id: true, code: true, fullName: true, specialty: true, phone: true } },
        amcContract: { select: { id: true, contractNumber: true, title: true } },
        warranty: { select: { id: true, warrantyNumber: true, status: true } },
        materialsUsed: { include: { material: true, warehouse: true } },
        quotations: { orderBy: { createdAt: 'desc' } },
        invoices: {
          include: { payments: true },
          orderBy: { createdAt: 'desc' },
        },
        technicianEarnings: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createBooking(
    companyId: string,
    actorUserId: string,
    dto: {
      customerId: string;
      projectId?: string;
      siteId?: string;
      serviceItemId?: string;
      technicianId?: string;
      amcContractId?: string;
      warrantyId?: string;
      title: string;
      serviceCategory?: string;
      priority?: string;
      serviceAddress?: string;
      scheduledAt: string;
      labourCharge?: number;
      visitingCharge?: number;
      advanceReceived?: number;
      customerComplaint?: string;
      notes?: string;
    },
  ) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: dto.customerId, companyId },
    });
    if (!customer) {
      throw new NotFoundException('Customer not found in company');
    }

    let serviceItem = null;
    if (dto.serviceItemId) {
      serviceItem = await this.prisma.serviceCatalogItem.findFirst({
        where: { id: dto.serviceItemId, companyId },
      });
      if (!serviceItem) throw new NotFoundException('Service catalog item not found');
    }

    if (dto.technicianId) {
      const tech = await this.prisma.technician.findFirst({
        where: { id: dto.technicianId, companyId, isActive: true },
      });
      if (!tech) throw new NotFoundException('Active technician not found');
    }

    if (dto.projectId) {
      const prj = await this.prisma.project.findFirst({
        where: { id: dto.projectId, companyId },
      });
      if (!prj) throw new NotFoundException('Project not found in company');
    }

    let covered = false;
    if (dto.amcContractId) {
      const amc = await this.prisma.amcContract.findFirst({
        where: { id: dto.amcContractId, companyId, customerId: customer.id },
      });
      if (!amc || amc.status !== AmcStatus.ACTIVE) {
        throw new BadRequestException('Selected AMC contract is not active for this customer');
      }
      if (amc.usedVisits >= amc.includedVisits) {
        throw new BadRequestException('AMC included visit quota has been exhausted');
      }
      covered = true;
    }

    if (dto.warrantyId) {
      const war = await this.prisma.warrantyRecord.findFirst({
        where: { id: dto.warrantyId, companyId, customerId: customer.id },
      });
      if (!war || war.status === WarrantyStatus.EXPIRED || new Date(war.endDate) < new Date()) {
        throw new BadRequestException('Warranty record is expired or invalid for this customer');
      }
      covered = true;
    }

    const count = await this.prisma.serviceBooking.count({ where: { companyId } });
    const bookingNumber = `SRV-${String(count + 1).padStart(5, '0')}`;
    const jobCode = `JOB-${String(count + 1).padStart(5, '0')}`;
    const defaultCharge = covered
      ? 0
      : Number(dto.labourCharge ?? serviceItem?.baseFee ?? 0);

    const booking = await this.prisma.serviceBooking.create({
      data: {
        companyId,
        bookingNumber,
        jobCode,
        customerId: customer.id,
        projectId: dto.projectId || null,
        siteId: dto.siteId || null,
        serviceItemId: dto.serviceItemId || null,
        technicianId: dto.technicianId || null,
        amcContractId: dto.amcContractId || null,
        warrantyId: dto.warrantyId || null,
        title: dto.title.trim(),
        serviceCategory:
          dto.serviceCategory?.trim().toUpperCase() ||
          serviceItem?.category ||
          'GENERAL_HANDYMAN',
        priority: dto.priority?.trim().toUpperCase() || 'NORMAL',
        serviceAddress: dto.serviceAddress?.trim() || customer.address || customer.city || 'Customer Site',
        scheduledAt: new Date(dto.scheduledAt),
        assignedAt: dto.technicianId ? new Date() : null,
        status: dto.technicianId ? ServiceBookingStatus.ASSIGNED : ServiceBookingStatus.BOOKED,
        isCoveredByAmcOrWarranty: covered,
        customerComplaint: dto.customerComplaint?.trim() || null,
        visitingCharge: roundMoney(dto.visitingCharge ?? 0),
        labourCharge: roundMoney(defaultCharge),
        advanceReceived: roundMoney(dto.advanceReceived ?? 0),
        notes: dto.notes?.trim() || null,
        createdById: actorUserId,
      },
      include: {
        customer: true,
        technician: true,
        serviceItem: true,
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ServiceBooking',
      entityId: booking.id,
      action: 'CREATED',
      afterData: booking,
    });

    return booking;
  }

  async assignTechnician(
    companyId: string,
    actorUserId: string,
    bookingId: string,
    technicianId: string,
  ) {
    const [booking, tech] = await Promise.all([
      this.prisma.serviceBooking.findFirst({ where: { id: bookingId, companyId } }),
      this.prisma.technician.findFirst({ where: { id: technicianId, companyId, isActive: true } }),
    ]);
    if (!booking) throw new NotFoundException('Service booking not found');
    if (!tech) throw new NotFoundException('Active technician not found');
    if (booking.status === ServiceBookingStatus.COMPLETED || booking.status === ServiceBookingStatus.INVOICED) {
      throw new BadRequestException(`Cannot reassign booking in status ${booking.status}`);
    }

    const updated = await this.prisma.serviceBooking.update({
      where: { id: booking.id },
      data: {
        technicianId: tech.id,
        assignedAt: new Date(),
        status: ServiceBookingStatus.ASSIGNED,
      },
      include: { technician: true, customer: true },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ServiceBooking',
      entityId: booking.id,
      action: 'TECHNICIAN_ASSIGNED',
      afterData: { technicianId: tech.id, technicianName: tech.fullName },
    });

    return updated;
  }

  async updateBookingDetails(
    companyId: string,
    actorUserId: string,
    bookingId: string,
    dto: {
      title?: string;
      customerId?: string;
      technicianId?: string;
      scheduledAt?: string;
      serviceAddress?: string;
      serviceCategory?: string;
      priority?: string;
      checkInAt?: string;
      checkOutAt?: string;
      customerComplaint?: string;
      inspectionFindings?: string;
      workPerformed?: string;
      additionalWorkApproved?: string;
      visitingCharge?: number;
      labourCharge?: number;
      transportCharge?: number;
      additionalCharge?: number;
      discountAmount?: number;
      advanceReceived?: number;
      technicianRemarks?: string;
      customerRemarks?: string;
      customerConfirmed?: boolean;
      adminApproved?: boolean;
      beforePhotos?: string[];
      afterPhotos?: string[];
      notes?: string;
    },
  ) {
    const existing = await this.prisma.serviceBooking.findFirst({
      where: { id: bookingId, companyId },
    });
    if (!existing) throw new NotFoundException('Service booking not found');

    if (dto.customerId && dto.customerId !== existing.customerId) {
      const cust = await this.prisma.customer.findFirst({
        where: { id: dto.customerId, companyId },
      });
      if (!cust) throw new NotFoundException('Customer not found in company');
    }
    if (dto.technicianId) {
      const tech = await this.prisma.technician.findFirst({
        where: { id: dto.technicianId, companyId },
      });
      if (!tech) throw new NotFoundException('Technician not found in company');
    }

    const techChanging =
      dto.technicianId !== undefined && dto.technicianId !== existing.technicianId;

    const updated = await this.prisma.serviceBooking.update({
      where: { id: existing.id },
      data: {
        ...(dto.title ? { title: dto.title.trim() } : {}),
        ...(dto.customerId ? { customerId: dto.customerId } : {}),
        ...(dto.technicianId !== undefined
          ? {
              technicianId: dto.technicianId || null,
              ...(techChanging && dto.technicianId
                ? {
                    assignedAt: new Date(),
                    ...(existing.status === ServiceBookingStatus.BOOKED
                      ? { status: ServiceBookingStatus.ASSIGNED }
                      : {}),
                  }
                : {}),
            }
          : {}),
        ...(dto.scheduledAt ? { scheduledAt: new Date(dto.scheduledAt) } : {}),
        ...(dto.serviceAddress !== undefined ? { serviceAddress: dto.serviceAddress.trim() || 'Customer Site' } : {}),
        ...(dto.serviceCategory ? { serviceCategory: dto.serviceCategory.trim().toUpperCase() } : {}),
        ...(dto.priority ? { priority: dto.priority.trim().toUpperCase() } : {}),
        ...(dto.checkInAt !== undefined ? { checkInAt: dto.checkInAt ? new Date(dto.checkInAt) : null } : {}),
        ...(dto.checkOutAt !== undefined ? { checkOutAt: dto.checkOutAt ? new Date(dto.checkOutAt) : null } : {}),
        ...(dto.customerComplaint !== undefined ? { customerComplaint: dto.customerComplaint || null } : {}),
        ...(dto.inspectionFindings !== undefined ? { inspectionFindings: dto.inspectionFindings || null } : {}),
        ...(dto.workPerformed !== undefined ? { workPerformed: dto.workPerformed || null } : {}),
        ...(dto.additionalWorkApproved !== undefined ? { additionalWorkApproved: dto.additionalWorkApproved || null } : {}),
        ...(dto.visitingCharge !== undefined ? { visitingCharge: roundMoney(dto.visitingCharge) } : {}),
        ...(dto.labourCharge !== undefined ? { labourCharge: roundMoney(dto.labourCharge) } : {}),
        ...(dto.transportCharge !== undefined ? { transportCharge: roundMoney(dto.transportCharge) } : {}),
        ...(dto.additionalCharge !== undefined ? { additionalCharge: roundMoney(dto.additionalCharge) } : {}),
        ...(dto.discountAmount !== undefined ? { discountAmount: roundMoney(dto.discountAmount) } : {}),
        ...(dto.advanceReceived !== undefined ? { advanceReceived: roundMoney(dto.advanceReceived) } : {}),
        ...(dto.technicianRemarks !== undefined ? { technicianRemarks: dto.technicianRemarks || null } : {}),
        ...(dto.customerRemarks !== undefined ? { customerRemarks: dto.customerRemarks || null } : {}),
        ...(dto.customerConfirmed !== undefined ? { customerConfirmed: dto.customerConfirmed } : {}),
        ...(dto.adminApproved !== undefined
          ? { adminApproved: dto.adminApproved, adminApprovedAt: dto.adminApproved ? new Date() : null }
          : {}),
        ...(dto.beforePhotos !== undefined ? { beforePhotos: dto.beforePhotos } : {}),
        ...(dto.afterPhotos !== undefined ? { afterPhotos: dto.afterPhotos } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes || null } : {}),
      },
      include: {
        customer: true,
        technician: true,
        materialsUsed: { include: { material: true } },
        quotations: true,
        invoices: true,
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ServiceBooking',
      entityId: existing.id,
      action: 'DETAILS_UPDATED',
      afterData: { jobCode: updated.jobCode, adminApproved: updated.adminApproved },
    });

    return updated;
  }

  async createQuotation(
    companyId: string,
    actorUserId: string,
    bookingId: string,
    dto: {
      quotationDate: string;
      validUntil?: string;
      visitingCharge?: number;
      labourCharge?: number;
      materialCharge?: number;
      transportCharge?: number;
      additionalCharge?: number;
      discountAmount?: number;
      gstRate?: number;
      notes?: string;
      items?: Array<{
        description: string;
        hsnSac?: string;
        itemType?: string;
        materialId?: string;
        qty: number;
        unitPrice: number;
      }>;
    },
  ) {
    const [booking, company] = await Promise.all([
      this.prisma.serviceBooking.findFirst({
        where: { id: bookingId, companyId },
        include: { customer: true },
      }),
      this.prisma.company.findUnique({ where: { id: companyId } }),
    ]);
    if (!booking || !company) throw new NotFoundException('Service booking not found');

    const itemLines = (dto.items ?? []).map((it) => ({
      description: it.description,
      hsnSac: it.hsnSac || '9954',
      itemType: it.itemType || 'SERVICE',
      materialId: it.materialId || null,
      qty: it.qty,
      unitPrice: roundMoney(it.unitPrice),
      total: roundMoney(it.qty * it.unitPrice),
    }));
    const materialLinesTotal = roundMoney(
      itemLines.filter((i) => i.itemType === 'MATERIAL').reduce((s, i) => s + i.total, 0),
    );

    const visiting = roundMoney(dto.visitingCharge ?? Number(booking.visitingCharge));
    const labour = roundMoney(dto.labourCharge ?? Number(booking.labourCharge));
    const material = roundMoney(
      dto.materialCharge !== undefined
        ? dto.materialCharge
        : materialLinesTotal > 0
          ? materialLinesTotal
          : Number(booking.materialCharge),
    );
    const transport = roundMoney(dto.transportCharge ?? Number(booking.transportCharge));
    const additional = roundMoney(dto.additionalCharge ?? Number(booking.additionalCharge));
    const discount = roundMoney(dto.discountAmount ?? Number(booking.discountAmount));

    const baseSum = visiting + labour + material + transport + additional;
    const rawSubtotal = baseSum > 0 ? baseSum - discount : itemLines.reduce((s, i) => s + i.total, 0) - discount;
    const taxable = Math.max(0, roundMoney(rawSubtotal));
    const gstRate = dto.gstRate ?? 18;
    const gst = calculateGstBreakdown(taxable, gstRate, company.stateCode, booking.customer.stateCode);

    const count = await this.prisma.serviceQuotation.count({ where: { companyId } });
    const quotationNumber = `EST-${String(count + 1).padStart(5, '0')}`;

    const quotation = await this.prisma.serviceQuotation.create({
      data: {
        companyId,
        quotationNumber,
        bookingId: booking.id,
        customerId: booking.customerId,
        quotationDate: new Date(`${dto.quotationDate.slice(0, 10)}T00:00:00.000Z`),
        validUntil: dto.validUntil ? new Date(`${dto.validUntil.slice(0, 10)}T00:00:00.000Z`) : null,
        status: 'SENT',
        visitingCharge: visiting,
        labourCharge: labour,
        materialCharge: material,
        transportCharge: transport,
        additionalCharge: additional,
        discountAmount: discount,
        gstRate,
        subtotal: gst.taxableAmount,
        cgstAmount: gst.cgstAmount,
        sgstAmount: gst.sgstAmount,
        igstAmount: gst.igstAmount,
        totalAmount: gst.totalAmount,
        items: itemLines,
        notes: dto.notes?.trim() || null,
        createdById: actorUserId,
      },
      include: { customer: true, booking: true },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ServiceQuotation',
      entityId: quotation.id,
      action: 'CREATED',
      afterData: quotation,
    });

    return quotation;
  }

  async approveQuotation(
    companyId: string,
    actorUserId: string,
    quotationId: string,
    approvedByCustomerName?: string,
  ) {
    const existing = await this.prisma.serviceQuotation.findFirst({
      where: { id: quotationId, companyId },
      include: { customer: true },
    });
    if (!existing) throw new NotFoundException('Service quotation not found');
    if (existing.status === 'APPROVED') {
      throw new ConflictException('Quotation is already approved');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const q = await tx.serviceQuotation.update({
        where: { id: existing.id },
        data: {
          status: 'APPROVED',
          approvedAt: new Date(),
          approvedByCustomerName: approvedByCustomerName?.trim() || existing.customer.name,
        },
        include: { customer: true, booking: true },
      });

      await tx.serviceBooking.update({
        where: { id: existing.bookingId },
        data: {
          visitingCharge: existing.visitingCharge,
          labourCharge: existing.labourCharge,
          materialCharge: existing.materialCharge,
          transportCharge: existing.transportCharge,
          additionalCharge: existing.additionalCharge,
          discountAmount: existing.discountAmount,
        },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'ServiceQuotation',
          entityId: existing.id,
          action: 'APPROVED',
          afterData: q,
        },
        tx,
      );

      return q;
    });

    return updated;
  }

  async consumeJobMaterial(
    companyId: string,
    actorUserId: string,
    bookingId: string,
    dto: { warehouseId: string; materialId: string; quantity: number; notes?: string },
  ) {
    if (dto.quantity <= 0) {
      throw new BadRequestException('Quantity must be positive');
    }

    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.serviceBooking.findFirst({
        where: { id: bookingId, companyId },
      });
      if (!booking) throw new NotFoundException('Service booking not found');
      if (booking.status === ServiceBookingStatus.INVOICED || booking.status === ServiceBookingStatus.CANCELLED) {
        throw new BadRequestException(`Cannot add material to booking in status ${booking.status}`);
      }

      const movRes = await this.inventory.applyMovement(tx, {
        companyId,
        movementType: StockMovementType.CONSUMPTION,
        warehouseId: dto.warehouseId,
        materialId: dto.materialId,
        projectId: booking.projectId,
        siteId: booking.siteId,
        quantityDelta: -dto.quantity,
        referenceType: 'ServiceBooking',
        referenceId: booking.id,
        activityTag: `Service Job ${booking.bookingNumber}`,
        reason: dto.notes?.trim() || `Consumed in handyman job ${booking.bookingNumber}`,
        createdById: actorUserId,
      });

      if (movRes.totalCost > 0) {
        await this.accounting.postBalancedJournal(
          {
            companyId,
            entryDate: new Date(),
            projectId: booking.projectId,
            siteId: booking.siteId,
            sourceType: 'SERVICE_MATERIAL_CONSUMPTION',
            sourceId: movRes.movement.id,
            narration: `Material consumed on Service Job ${booking.bookingNumber}`,
            createdById: actorUserId,
            lines: [
              { accountCode: '5002', debit: movRes.totalCost, credit: 0 },
              { accountCode: '1100', debit: 0, credit: movRes.totalCost },
            ],
          },
          tx,
        );
      }

      const jobMat = await tx.serviceJobMaterial.create({
        data: {
          companyId,
          bookingId: booking.id,
          warehouseId: dto.warehouseId,
          materialId: dto.materialId,
          quantity: dto.quantity,
          unitCost: movRes.unitCost,
          totalCost: movRes.totalCost,
          stockMovementId: movRes.movement.id,
        },
        include: { material: true, warehouse: true },
      });

      const nextMatCharge = roundMoney(Number(booking.materialCharge) + movRes.totalCost);
      await tx.serviceBooking.update({
        where: { id: booking.id },
        data: {
          materialCharge: nextMatCharge,
          status:
            booking.status === ServiceBookingStatus.BOOKED || booking.status === ServiceBookingStatus.ASSIGNED
              ? ServiceBookingStatus.IN_PROGRESS
              : booking.status,
        },
      });

      return jobMat;
    });
  }

  async completeBooking(
    companyId: string,
    actorUserId: string,
    bookingId: string,
    dto: { labourCharge?: number; hoursSpent?: number; notes?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.serviceBooking.findFirst({
        where: { id: bookingId, companyId },
        include: { technician: true },
      });
      if (!booking) throw new NotFoundException('Service booking not found');
      if (booking.status === ServiceBookingStatus.COMPLETED || booking.status === ServiceBookingStatus.INVOICED) {
        throw new BadRequestException(`Booking is already ${booking.status}`);
      }

      const finalLabour =
        dto.labourCharge !== undefined ? roundMoney(dto.labourCharge) : Number(booking.labourCharge);
      const grossJobAmount = roundMoney(finalLabour + Number(booking.materialCharge));

      const updated = await tx.serviceBooking.update({
        where: { id: booking.id },
        data: {
          status: ServiceBookingStatus.COMPLETED,
          completedAt: new Date(),
          labourCharge: finalLabour,
          notes: dto.notes ? `${booking.notes ? booking.notes + ' | ' : ''}${dto.notes}` : booking.notes,
        },
      });

      if (booking.amcContractId) {
        await tx.amcContract.update({
          where: { id: booking.amcContractId },
          data: { usedVisits: { increment: 1 } },
        });
      }

      if (booking.warrantyId) {
        await tx.warrantyRecord.update({
          where: { id: booking.warrantyId },
          data: { status: WarrantyStatus.CLAIMED },
        });
      }

      // Accrue technician earning if technician assigned
      let earningRecord = null;
      if (booking.technician) {
        const tech = booking.technician;
        let earningAmount = 0;
        if (tech.payoutModel === TechnicianPayoutModel.FIXED_JOB) {
          earningAmount = roundMoney(Number(tech.baseRate));
        } else if (tech.payoutModel === TechnicianPayoutModel.HOURLY) {
          earningAmount = roundMoney(Number(tech.baseRate) * (dto.hoursSpent ?? 1));
        } else {
          // COMMISSION_PERCENT (if AMC/warranty covered at 0 customer labour, fall back to tech baseRate if set)
          const basis = finalLabour > 0 ? finalLabour : Number(tech.baseRate);
          earningAmount =
            finalLabour > 0
              ? roundMoney((basis * Number(tech.commissionPercent)) / 100)
              : roundMoney(basis);
        }

        if (earningAmount > 0) {
          const earningDate = new Date();
          const journal = await this.accounting.postBalancedJournal(
            {
              companyId,
              entryDate: earningDate,
              projectId: booking.projectId,
              siteId: booking.siteId,
              sourceType: 'TECHNICIAN_EARNING',
              sourceId: booking.id,
              narration: `Technician earning accrued for ${tech.fullName} (${booking.bookingNumber})`,
              createdById: actorUserId,
              lines: [
                { accountCode: '5004', debit: earningAmount, credit: 0 },
                { accountCode: '2003', debit: 0, credit: earningAmount },
              ],
            },
            tx,
          );

          earningRecord = await tx.technicianEarning.create({
            data: {
              companyId,
              technicianId: tech.id,
              bookingId: booking.id,
              earningDate,
              grossJobAmount,
              earningAmount,
              status: TechnicianEarningStatus.ACCRUED,
              accrualJournalEntryId: journal.id,
            },
          });
        }
      }

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'ServiceBooking',
          entityId: booking.id,
          action: 'COMPLETED',
          afterData: { updated, earningRecord },
        },
        tx,
      );

      return { booking: updated, earning: earningRecord };
    });
  }

  // --- AMC Contracts ---
  async listAmcs(companyId: string) {
    return this.prisma.amcContract.findMany({
      where: { companyId },
      include: {
        customer: { select: { id: true, code: true, name: true, stateCode: true } },
        project: { select: { id: true, code: true, name: true } },
        _count: { select: { bookings: true, preventiveSchedules: true, invoices: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createAmc(
    companyId: string,
    actorUserId: string,
    dto: {
      customerId: string;
      projectId?: string;
      title: string;
      startDate: string;
      endDate: string;
      contractValue: number;
      gstRate?: number;
      billingFrequency?: AmcBillingFrequency;
      includedVisits?: number;
      notes?: string;
    },
  ) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: dto.customerId, companyId },
    });
    if (!customer) throw new NotFoundException('Customer not found in company');

    const count = await this.prisma.amcContract.count({ where: { companyId } });
    const contractNumber = `AMC-${String(count + 1).padStart(5, '0')}`;

    const amc = await this.prisma.amcContract.create({
      data: {
        companyId,
        contractNumber,
        customerId: customer.id,
        projectId: dto.projectId || null,
        title: dto.title.trim(),
        startDate: new Date(`${dto.startDate.slice(0, 10)}T00:00:00.000Z`),
        endDate: new Date(`${dto.endDate.slice(0, 10)}T00:00:00.000Z`),
        contractValue: roundMoney(dto.contractValue),
        gstRate: dto.gstRate ?? 18,
        billingFrequency: dto.billingFrequency ?? AmcBillingFrequency.ANNUAL,
        includedVisits: dto.includedVisits ?? 4,
        notes: dto.notes?.trim() || null,
      },
      include: { customer: true, project: true },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'AmcContract',
      entityId: amc.id,
      action: 'CREATED',
      afterData: amc,
    });
    return amc;
  }

  async invoiceAmc(
    companyId: string,
    actorUserId: string,
    amcId: string,
    dto: { invoiceDate: string; amount?: number; gstRate?: number; notes?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const [amc, company] = await Promise.all([
        tx.amcContract.findFirst({
          where: { id: amcId, companyId },
          include: { customer: true },
        }),
        tx.company.findUnique({ where: { id: companyId } }),
      ]);
      if (!amc || !company) throw new NotFoundException('AMC contract not found');

      const taxable = dto.amount ?? Number(amc.contractValue);
      const effectiveGstRate = dto.gstRate !== undefined ? dto.gstRate : Number(amc.gstRate);
      const gst = calculateGstBreakdown(
        taxable,
        effectiveGstRate,
        company.stateCode,
        amc.customer.stateCode,
      );
      const prefix = (company.invoicePrefix || 'INV').trim().toUpperCase();
      const invCount = await tx.serviceInvoice.count({ where: { companyId } });
      let seq = invCount + 1;
      let invoiceNumber = `${prefix}-${String(seq).padStart(5, '0')}`;
      while (
        await tx.serviceInvoice.findUnique({
          where: { companyId_invoiceNumber: { companyId, invoiceNumber } },
        })
      ) {
        seq += 1;
        invoiceNumber = `${prefix}-${String(seq).padStart(5, '0')}`;
      }
      const invDate = new Date(`${dto.invoiceDate.slice(0, 10)}T00:00:00.000Z`);

      const invoice = await tx.serviceInvoice.create({
        data: {
          companyId,
          invoiceNumber,
          customerId: amc.customerId,
          projectId: amc.projectId,
          amcContractId: amc.id,
          invoiceDate: invDate,
          subtotal: gst.taxableAmount,
          cgstAmount: gst.cgstAmount,
          sgstAmount: gst.sgstAmount,
          igstAmount: gst.igstAmount,
          totalAmount: gst.totalAmount,
          notes: dto.notes?.trim() || `AMC Billing for ${amc.contractNumber}`,
          createdById: actorUserId,
        },
      });

      const journal = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: invDate,
          projectId: amc.projectId,
          sourceType: 'AMC_INVOICE',
          sourceId: invoice.id,
          narration: `AMC Invoice ${invoiceNumber} (${amc.contractNumber})`,
          createdById: actorUserId,
          lines: [
            { accountCode: '1300', debit: gst.totalAmount, credit: 0 },
            { accountCode: '4002', debit: 0, credit: gst.taxableAmount },
            { accountCode: '2201', debit: 0, credit: gst.cgstAmount },
            { accountCode: '2202', debit: 0, credit: gst.sgstAmount },
            { accountCode: '2203', debit: 0, credit: gst.igstAmount },
          ],
        },
        tx,
      );

      await tx.amcContract.update({
        where: { id: amc.id },
        data: { journalEntryId: journal.id },
      });

      return tx.serviceInvoice.update({
        where: { id: invoice.id },
        data: { journalEntryId: journal.id },
        include: { customer: true, amcContract: true },
      });
    });
  }

  // --- Preventive Maintenance ---
  async listPreventiveSchedules(companyId: string) {
    return this.prisma.preventiveSchedule.findMany({
      where: { companyId },
      include: {
        customer: { select: { id: true, code: true, name: true } },
        amcContract: { select: { id: true, contractNumber: true, title: true } },
        assignedTechnician: { select: { id: true, code: true, fullName: true } },
        project: { select: { id: true, code: true, name: true } },
      },
      orderBy: { nextDueDate: 'asc' },
    });
  }

  async createPreventiveSchedule(
    companyId: string,
    actorUserId: string,
    dto: {
      title: string;
      customerId: string;
      amcContractId?: string;
      projectId?: string;
      siteId?: string;
      assignedTechnicianId?: string;
      assetOrArea: string;
      frequencyDays: number;
      nextDueDate: string;
    },
  ) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: dto.customerId, companyId },
    });
    if (!customer) throw new NotFoundException('Customer not found');

    const count = await this.prisma.preventiveSchedule.count({ where: { companyId } });
    const scheduleCode = `PM-${String(count + 1).padStart(5, '0')}`;

    const sched = await this.prisma.preventiveSchedule.create({
      data: {
        companyId,
        scheduleCode,
        title: dto.title.trim(),
        customerId: customer.id,
        amcContractId: dto.amcContractId || null,
        projectId: dto.projectId || null,
        siteId: dto.siteId || null,
        assignedTechnicianId: dto.assignedTechnicianId || null,
        assetOrArea: dto.assetOrArea.trim(),
        frequencyDays: dto.frequencyDays,
        nextDueDate: new Date(`${dto.nextDueDate.slice(0, 10)}T00:00:00.000Z`),
      },
      include: { customer: true, amcContract: true, assignedTechnician: true },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'PreventiveSchedule',
      entityId: sched.id,
      action: 'CREATED',
      afterData: sched,
    });
    return sched;
  }

  async generateJobFromPreventiveSchedule(
    companyId: string,
    actorUserId: string,
    scheduleId: string,
  ) {
    const sched = await this.prisma.preventiveSchedule.findFirst({
      where: { id: scheduleId, companyId, isActive: true },
      include: { customer: true },
    });
    if (!sched) throw new NotFoundException('Active preventive schedule not found');

    const booking = await this.createBooking(companyId, actorUserId, {
      customerId: sched.customerId,
      projectId: sched.projectId ?? undefined,
      siteId: sched.siteId ?? undefined,
      technicianId: sched.assignedTechnicianId ?? undefined,
      amcContractId: sched.amcContractId ?? undefined,
      title: `[PM] ${sched.title} — ${sched.assetOrArea}`,
      serviceAddress: sched.customer.address || sched.customer.city || 'Customer Site',
      scheduledAt: sched.nextDueDate.toISOString(),
      labourCharge: 0,
      notes: `Auto-generated from Preventive Schedule ${sched.scheduleCode}`,
    });

    const nextDate = new Date(sched.nextDueDate);
    nextDate.setUTCDate(nextDate.getUTCDate() + sched.frequencyDays);

    await this.prisma.preventiveSchedule.update({
      where: { id: sched.id },
      data: {
        lastCompletedDate: sched.nextDueDate,
        nextDueDate: nextDate,
      },
    });

    await this.queue.enqueue(
      'maintenance-jobs',
      'PM_JOB_GENERATED',
      { scheduleId: sched.id, bookingId: booking.id, bookingNumber: booking.bookingNumber },
      companyId,
    );

    return booking;
  }

  // --- Warranty Tracking ---
  async listWarranties(companyId: string) {
    return this.prisma.warrantyRecord.findMany({
      where: { companyId },
      include: {
        customer: { select: { id: true, code: true, name: true } },
        project: { select: { id: true, code: true, name: true } },
        serviceBooking: { select: { id: true, bookingNumber: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createWarranty(
    companyId: string,
    actorUserId: string,
    dto: {
      customerId: string;
      projectId?: string;
      serviceBookingId?: string;
      itemOrWorkDescription: string;
      warrantyType?: WarrantyType;
      startDate: string;
      endDate: string;
      terms?: string;
    },
  ) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: dto.customerId, companyId },
    });
    if (!customer) throw new NotFoundException('Customer not found');

    const count = await this.prisma.warrantyRecord.count({ where: { companyId } });
    const warrantyNumber = `WRN-${String(count + 1).padStart(5, '0')}`;

    const warranty = await this.prisma.warrantyRecord.create({
      data: {
        companyId,
        warrantyNumber,
        customerId: customer.id,
        projectId: dto.projectId || null,
        serviceBookingId: dto.serviceBookingId || null,
        itemOrWorkDescription: dto.itemOrWorkDescription.trim(),
        warrantyType: dto.warrantyType ?? WarrantyType.WORKMANSHIP,
        startDate: new Date(`${dto.startDate.slice(0, 10)}T00:00:00.000Z`),
        endDate: new Date(`${dto.endDate.slice(0, 10)}T00:00:00.000Z`),
        terms: dto.terms?.trim() || null,
      },
      include: { customer: true, project: true },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'WarrantyRecord',
      entityId: warranty.id,
      action: 'CREATED',
      afterData: warranty,
    });
    return warranty;
  }

  // --- Service Invoicing & Payments ---
  async listInvoices(companyId: string) {
    return this.prisma.serviceInvoice.findMany({
      where: { companyId },
      include: {
        customer: { select: { id: true, code: true, name: true, stateCode: true } },
        project: { select: { id: true, code: true, name: true } },
        booking: { select: { id: true, bookingNumber: true, title: true } },
        amcContract: { select: { id: true, contractNumber: true, title: true } },
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createDirectInvoice(
    companyId: string,
    actorUserId: string,
    dto: {
      customerId: string;
      projectId?: string;
      invoiceDate: string;
      subtotal: number;
      gstRate: number;
      sacCode?: string;
      notes?: string;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const [customer, company] = await Promise.all([
        tx.customer.findFirst({ where: { id: dto.customerId, companyId } }),
        tx.company.findUnique({ where: { id: companyId } }),
      ]);
      if (!customer || !company) {
        throw new NotFoundException('Customer or company not found');
      }
      if (dto.projectId) {
        const proj = await tx.project.findFirst({ where: { id: dto.projectId, companyId } });
        if (!proj) throw new NotFoundException('Project not found in company');
      }

      const taxable = roundMoney(dto.subtotal);
      const gst = calculateGstBreakdown(
        taxable,
        Number(dto.gstRate ?? 0),
        company.stateCode,
        customer.stateCode,
      );

      const prefix = (company.invoicePrefix || 'INV').trim().toUpperCase();
      const count = await tx.serviceInvoice.count({ where: { companyId } });
      let seq = count + 1;
      let invoiceNumber = `${prefix}-${String(seq).padStart(5, '0')}`;
      while (
        await tx.serviceInvoice.findUnique({
          where: { companyId_invoiceNumber: { companyId, invoiceNumber } },
        })
      ) {
        seq += 1;
        invoiceNumber = `${prefix}-${String(seq).padStart(5, '0')}`;
      }
      const invDate = new Date(`${dto.invoiceDate.slice(0, 10)}T00:00:00.000Z`);

      const invoice = await tx.serviceInvoice.create({
        data: {
          companyId,
          invoiceNumber,
          customerId: customer.id,
          projectId: dto.projectId || null,
          invoiceDate: invDate,
          subtotal: gst.taxableAmount,
          cgstAmount: gst.cgstAmount,
          sgstAmount: gst.sgstAmount,
          igstAmount: gst.igstAmount,
          totalAmount: gst.totalAmount,
          paidAmount: 0,
          status: 'UNPAID',
          sacCode: dto.sacCode?.trim() || '9954',
          notes: dto.notes?.trim() || `Direct Service / Renovation Invoice (${dto.gstRate}% GST)`,
          createdById: actorUserId,
        },
      });

      const journal = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: invDate,
          projectId: dto.projectId || null,
          sourceType: 'SERVICE_INVOICE',
          sourceId: invoice.id,
          narration: `Service Invoice ${invoiceNumber} (${customer.name}, ${dto.gstRate}% GST)`,
          createdById: actorUserId,
          lines: [
            { accountCode: '1300', debit: gst.totalAmount, credit: 0 },
            { accountCode: '4001', debit: 0, credit: gst.taxableAmount },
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
          action: 'CREATED',
          afterData: finalized,
        },
        tx,
      );

      return finalized;
    });
  }

  async updateInvoiceGst(
    companyId: string,
    actorUserId: string,
    invoiceId: string,
    dto: { gstRate: number; sacCode?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const [invoice, company] = await Promise.all([
        tx.serviceInvoice.findFirst({
          where: { id: invoiceId, companyId },
          include: { customer: true },
        }),
        tx.company.findUnique({ where: { id: companyId } }),
      ]);
      if (!invoice || !company) throw new NotFoundException('Service invoice not found');
      if (invoice.status === 'CANCELLED') {
        throw new ConflictException('Cannot change GST on a cancelled invoice');
      }

      const taxable = roundMoney(Number(invoice.subtotal));
      const nextGst = calculateGstBreakdown(
        taxable,
        Number(dto.gstRate ?? 0),
        company.stateCode,
        invoice.customer.stateCode,
      );

      const paid = roundMoney(Number(invoice.paidAmount));
      if (nextGst.totalAmount < paid) {
        throw new BadRequestException(
          `Cannot apply ${dto.gstRate}% GST: new total (${nextGst.totalAmount}) would be less than already paid amount (${paid})`,
        );
      }

      const dCgst = roundMoney(nextGst.cgstAmount - Number(invoice.cgstAmount));
      const dSgst = roundMoney(nextGst.sgstAmount - Number(invoice.sgstAmount));
      const dIgst = roundMoney(nextGst.igstAmount - Number(invoice.igstAmount));
      const dTotal = roundMoney(dCgst + dSgst + dIgst);

      if (Math.abs(dTotal) > 0.005 || Math.abs(dCgst) > 0.005 || Math.abs(dSgst) > 0.005 || Math.abs(dIgst) > 0.005) {
        const lines: Array<{ accountCode: string; debit: number; credit: number }> = [];
        if (dTotal > 0) lines.push({ accountCode: '1300', debit: dTotal, credit: 0 });
        else if (dTotal < 0) lines.push({ accountCode: '1300', debit: 0, credit: Math.abs(dTotal) });

        if (dCgst > 0) lines.push({ accountCode: '2201', debit: 0, credit: dCgst });
        else if (dCgst < 0) lines.push({ accountCode: '2201', debit: Math.abs(dCgst), credit: 0 });

        if (dSgst > 0) lines.push({ accountCode: '2202', debit: 0, credit: dSgst });
        else if (dSgst < 0) lines.push({ accountCode: '2202', debit: Math.abs(dSgst), credit: 0 });

        if (dIgst > 0) lines.push({ accountCode: '2203', debit: 0, credit: dIgst });
        else if (dIgst < 0) lines.push({ accountCode: '2203', debit: Math.abs(dIgst), credit: 0 });

        if (lines.length > 0) {
          await this.accounting.postBalancedJournal(
            {
              companyId,
              entryDate: new Date(),
              projectId: invoice.projectId,
              sourceType: 'SERVICE_INVOICE_GST_ADJUST',
              sourceId: invoice.id,
              narration: `GST option updated to ${dto.gstRate}% on ${invoice.invoiceNumber}`,
              createdById: actorUserId,
              lines,
            },
            tx,
          );
        }
      }

      const nextStatus =
        paid >= nextGst.totalAmount ? 'PAID' : paid > 0 ? 'PARTIALLY_PAID' : 'UNPAID';

      const updated = await tx.serviceInvoice.update({
        where: { id: invoice.id },
        data: {
          cgstAmount: nextGst.cgstAmount,
          sgstAmount: nextGst.sgstAmount,
          igstAmount: nextGst.igstAmount,
          totalAmount: nextGst.totalAmount,
          status: nextStatus,
          ...(dto.sacCode !== undefined ? { sacCode: dto.sacCode.trim() || '9954' } : {}),
        },
        include: { customer: true, project: true, booking: true, amcContract: true },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'ServiceInvoice',
          entityId: invoice.id,
          action: 'GST_UPDATED',
          beforeData: {
            cgstAmount: invoice.cgstAmount,
            sgstAmount: invoice.sgstAmount,
            igstAmount: invoice.igstAmount,
            totalAmount: invoice.totalAmount,
          },
          afterData: {
            gstRate: dto.gstRate,
            cgstAmount: updated.cgstAmount,
            sgstAmount: updated.sgstAmount,
            igstAmount: updated.igstAmount,
            totalAmount: updated.totalAmount,
          },
        },
        tx,
      );

      return updated;
    });
  }

  async invoiceBooking(
    companyId: string,
    actorUserId: string,
    bookingId: string,
    dto: { invoiceDate: string; gstRate?: number; notes?: string; autoComplete?: boolean },
  ) {
    if (dto.autoComplete) {
      const pre = await this.prisma.serviceBooking.findFirst({
        where: { id: bookingId, companyId },
      });
      if (
        pre &&
        pre.status !== ServiceBookingStatus.COMPLETED &&
        pre.status !== ServiceBookingStatus.INVOICED &&
        pre.status !== ServiceBookingStatus.CANCELLED
      ) {
        await this.completeBooking(companyId, actorUserId, bookingId, {});
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const [booking, company] = await Promise.all([
        tx.serviceBooking.findFirst({
          where: { id: bookingId, companyId },
          include: { customer: true, serviceItem: true },
        }),
        tx.company.findUnique({ where: { id: companyId } }),
      ]);
      if (!booking || !company) throw new NotFoundException('Service booking not found');
      const existingActiveInv = await tx.serviceInvoice.findFirst({
        where: { bookingId: booking.id, companyId, status: { not: 'CANCELLED' } },
      });
      if (existingActiveInv || booking.status === ServiceBookingStatus.INVOICED) {
        throw new ConflictException('Service booking already has an active invoice');
      }
      if (booking.status !== ServiceBookingStatus.COMPLETED) {
        throw new BadRequestException('Complete the service booking before generating an invoice');
      }

      const taxable = roundMoney(
        Math.max(
          0,
          Number(booking.visitingCharge) +
            Number(booking.labourCharge) +
            Number(booking.materialCharge) +
            Number(booking.transportCharge) +
            Number(booking.additionalCharge) -
            Number(booking.discountAmount),
        ),
      );
      if (taxable <= 0) {
        throw new BadRequestException(
          'Booking net taxable total is ₹0 (AMC/Warranty covered). No billable invoice required.',
        );
      }

      const gstRate = dto.gstRate ?? Number(booking.serviceItem?.gstRate ?? 18);
      const gst = calculateGstBreakdown(
        taxable,
        gstRate,
        company.stateCode,
        booking.customer.stateCode,
      );

      const prefix = (company.invoicePrefix || 'INV').trim().toUpperCase();
      const count = await tx.serviceInvoice.count({ where: { companyId } });
      let seq = count + 1;
      let invoiceNumber = `${prefix}-${String(seq).padStart(5, '0')}`;
      while (
        await tx.serviceInvoice.findUnique({
          where: { companyId_invoiceNumber: { companyId, invoiceNumber } },
        })
      ) {
        seq += 1;
        invoiceNumber = `${prefix}-${String(seq).padStart(5, '0')}`;
      }
      const invDate = new Date(`${dto.invoiceDate.slice(0, 10)}T00:00:00.000Z`);

      const invoice = await tx.serviceInvoice.create({
        data: {
          companyId,
          invoiceNumber,
          customerId: booking.customerId,
          projectId: booking.projectId,
          bookingId: booking.id,
          invoiceDate: invDate,
          subtotal: gst.taxableAmount,
          cgstAmount: gst.cgstAmount,
          sgstAmount: gst.sgstAmount,
          igstAmount: gst.igstAmount,
          totalAmount: gst.totalAmount,
          paidAmount: roundMoney(Math.min(gst.totalAmount, Number(booking.advanceReceived))),
          status:
            Number(booking.advanceReceived) >= gst.totalAmount
              ? 'PAID'
              : Number(booking.advanceReceived) > 0
                ? 'PARTIALLY_PAID'
                : 'UNPAID',
          notes: dto.notes?.trim() || `Service Invoice for ${booking.bookingNumber}`,
          createdById: actorUserId,
        },
      });

      const journal = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: invDate,
          projectId: booking.projectId,
          siteId: booking.siteId,
          sourceType: 'SERVICE_INVOICE',
          sourceId: invoice.id,
          narration: `Service Invoice ${invoiceNumber} (${booking.bookingNumber})`,
          createdById: actorUserId,
          lines: [
            { accountCode: '1300', debit: gst.totalAmount, credit: 0 },
            { accountCode: '4001', debit: 0, credit: gst.taxableAmount },
            { accountCode: '2201', debit: 0, credit: gst.cgstAmount },
            { accountCode: '2202', debit: 0, credit: gst.sgstAmount },
            { accountCode: '2203', debit: 0, credit: gst.igstAmount },
          ],
        },
        tx,
      );

      await tx.serviceBooking.update({
        where: { id: booking.id },
        data: { status: ServiceBookingStatus.INVOICED },
      });

      const finalized = await tx.serviceInvoice.update({
        where: { id: invoice.id },
        data: { journalEntryId: journal.id },
        include: { customer: true, booking: true },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'ServiceInvoice',
          entityId: invoice.id,
          action: 'CREATED',
          afterData: finalized,
        },
        tx,
      );

      return finalized;
    });
  }

  async recordInvoicePayment(
    companyId: string,
    actorUserId: string,
    invoiceId: string,
    dto: {
      paymentDate: string;
      amount: number;
      paymentMode: PaymentMode;
      referenceNo?: string;
      idempotencyKey?: string;
    },
  ) {
    if (dto.amount <= 0) {
      throw new BadRequestException('Payment amount must be positive');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.idempotencyKey) {
        const dup = await tx.serviceInvoicePayment.findUnique({
          where: {
            companyId_idempotencyKey: { companyId, idempotencyKey: dto.idempotencyKey },
          },
        });
        if (dup) {
          throw new ConflictException('Duplicate invoice payment blocked (idempotencyKey)');
        }
      }

      const invoice = await tx.serviceInvoice.findFirst({
        where: { id: invoiceId, companyId },
        include: { customer: true },
      });
      if (!invoice) throw new NotFoundException('Service invoice not found');

      const remaining = roundMoney(Number(invoice.totalAmount) - Number(invoice.paidAmount));
      if (remaining <= 0) {
        throw new ConflictException('Invoice is already fully paid');
      }
      if (roundMoney(dto.amount) > remaining) {
        throw new BadRequestException(
          `Overpayment blocked: requested ${dto.amount}, remaining ${remaining}`,
        );
      }

      const payDate = new Date(`${dto.paymentDate.slice(0, 10)}T00:00:00.000Z`);
      const debitAcc = dto.paymentMode === PaymentMode.CASH ? '1001' : '1002';
      const journal = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: payDate,
          projectId: invoice.projectId,
          sourceType: 'SERVICE_INVOICE_PAYMENT',
          sourceId: invoice.id,
          narration: `Receipt against ${invoice.invoiceNumber} from ${invoice.customer.name}`,
          createdById: actorUserId,
          lines: [
            { accountCode: debitAcc, debit: roundMoney(dto.amount), credit: 0 },
            { accountCode: '1300', debit: 0, credit: roundMoney(dto.amount) },
          ],
        },
        tx,
      );

      const payment = await tx.serviceInvoicePayment.create({
        data: {
          companyId,
          invoiceId: invoice.id,
          paymentDate: payDate,
          amount: roundMoney(dto.amount),
          paymentMode: dto.paymentMode,
          referenceNo: dto.referenceNo?.trim() || null,
          idempotencyKey: dto.idempotencyKey?.trim() || null,
          journalEntryId: journal.id,
          recordedById: actorUserId,
        },
      });

      const nextPaid = roundMoney(Number(invoice.paidAmount) + Number(payment.amount));
      const nextStatus = nextPaid >= Number(invoice.totalAmount) ? 'PAID' : 'PARTIALLY_PAID';

      const updatedInvoice = await tx.serviceInvoice.update({
        where: { id: invoice.id },
        data: { paidAmount: nextPaid, status: nextStatus },
      });

      return { payment, invoice: updatedInvoice };
    });
  }

  // --- Technician Earnings & Payouts ---
  async listTechnicianEarnings(companyId: string, technicianId?: string) {
    return this.prisma.technicianEarning.findMany({
      where: {
        companyId,
        ...(technicianId ? { technicianId } : {}),
      },
      include: {
        technician: { select: { id: true, code: true, fullName: true, payoutModel: true } },
        booking: { select: { id: true, bookingNumber: true, title: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async payTechnicianEarning(
    companyId: string,
    actorUserId: string,
    earningId: string,
    dto: { paymentDate: string; paymentMode: PaymentMode; referenceNo?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const earning = await tx.technicianEarning.findFirst({
        where: { id: earningId, companyId },
        include: { technician: true, booking: true },
      });
      if (!earning) throw new NotFoundException('Technician earning record not found');
      if (earning.status === TechnicianEarningStatus.PAID) {
        throw new ConflictException('Technician earning is already paid');
      }

      const payDate = new Date(`${dto.paymentDate.slice(0, 10)}T00:00:00.000Z`);
      const creditAcc = dto.paymentMode === PaymentMode.CASH ? '1001' : '1002';

      const journal = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: payDate,
          projectId: earning.booking.projectId,
          siteId: earning.booking.siteId,
          sourceType: 'TECHNICIAN_PAYOUT',
          sourceId: earning.id,
          narration: `Technician payout to ${earning.technician.fullName} (${earning.booking.bookingNumber})`,
          createdById: actorUserId,
          lines: [
            { accountCode: '2003', debit: Number(earning.earningAmount), credit: 0 },
            { accountCode: creditAcc, debit: 0, credit: Number(earning.earningAmount) },
          ],
        },
        tx,
      );

      const updated = await tx.technicianEarning.update({
        where: { id: earning.id },
        data: {
          status: TechnicianEarningStatus.PAID,
          paidDate: payDate,
          paymentMode: dto.paymentMode,
          referenceNo: dto.referenceNo?.trim() || null,
          payoutJournalEntryId: journal.id,
        },
        include: { technician: true, booking: true },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'TechnicianEarning',
          entityId: earning.id,
          action: 'PAID',
          afterData: updated,
        },
        tx,
      );

      return updated;
    });
  }

  async cancelInvoice(
    companyId: string,
    actorUserId: string,
    invoiceId: string,
    reason: string,
  ) {
    const invoice = await this.prisma.serviceInvoice.findFirst({
      where: { id: invoiceId, companyId },
    });
    if (!invoice) throw new NotFoundException('Service invoice not found');
    if (invoice.status === 'CANCELLED') {
      throw new ConflictException('Invoice is already cancelled');
    }
    if (Number(invoice.paidAmount) > 0) {
      throw new BadRequestException('Cannot cancel an invoice with recorded payments');
    }

    if (invoice.journalEntryId) {
      await this.accounting.reverseJournal(
        companyId,
        invoice.journalEntryId,
        actorUserId,
        `Invoice ${invoice.invoiceNumber} cancelled: ${reason}`,
      );
    }

    const updated = await this.prisma.serviceInvoice.update({
      where: { id: invoice.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancelReason: reason?.trim() || 'Cancelled by Admin',
      },
      include: { customer: true },
    });

    if (invoice.bookingId) {
      const otherActive = await this.prisma.serviceInvoice.findFirst({
        where: {
          bookingId: invoice.bookingId,
          companyId,
          id: { not: invoice.id },
          status: { not: 'CANCELLED' },
        },
      });
      if (!otherActive) {
        await this.prisma.serviceBooking.update({
          where: { id: invoice.bookingId },
          data: { status: ServiceBookingStatus.COMPLETED },
        });
      }
    }

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'ServiceInvoice',
      entityId: invoice.id,
      action: 'CANCELLED',
      afterData: { status: updated.status, cancelReason: updated.cancelReason },
    });

    return updated;
  }
}
