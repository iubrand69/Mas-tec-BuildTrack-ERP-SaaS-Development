import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BusinessDivision,
  CustomerType,
  DiscountType,
  ProjectCategory,
  ProjectStatus,
  QuotationDocMode,
  QuotationLifecycleStatus,
  QuotationPricingFormat,
  RenovationScopeStatus,
  ServiceBookingStatus,
  TaxMode,
} from '@prisma/client';
import {
  calculateQuotationTotals,
  Permission,
  roundMoney,
} from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';

export interface QuotationSectionInput {
  tempId?: string;
  title: string;
  roomName?: string;
  sectionType?: string;
  sortOrder?: number;
  notes?: string;
}

export interface QuotationItemInput {
  sectionTempId?: string;
  sectionId?: string;
  sectionTitle?: string;
  roomName?: string;
  workCategory: string;
  itemCode?: string;
  description: string;
  specifications?: string;
  brandMaterial?: string;
  sizeDimensions?: string;
  unit?: string;
  customUnit?: string;
  quantity: number;
  materialRate?: number;
  labourRate?: number;
  equipmentRate?: number;
  unitRate?: number;
  discountType?: DiscountType;
  discountValue?: number;
  taxRate?: number | null;
  internalMaterialCost?: number;
  internalLabourCost?: number;
  internalEquipmentCost?: number;
  warrantyText?: string;
  existingCondition?: string;
  proposedWork?: string;
  colorFinish?: string;
  notes?: string;
  materialId?: string;
  sourceBoqRef?: string;
}

export interface SaveQuotationDto {
  docMode?: QuotationDocMode;
  division: BusinessDivision;
  quotationDate: string;
  validUntil?: string;
  referenceNumber?: string;
  salespersonId?: string;
  customerId?: string;
  newCustomer?: {
    code?: string;
    name: string;
    customerType?: CustomerType;
    companyName?: string;
    contactPerson?: string;
    phone?: string;
    whatsappPhone?: string;
    email?: string;
    gstin?: string;
    pan?: string;
    stateCode?: string;
    billingAddress?: string;
    siteAddress?: string;
    city?: string;
    pinCode?: string;
    country?: string;
    notes?: string;
    additionalContacts?: any[];
    additionalAddresses?: any[];
  };
  projectName: string;
  projectLocation?: string;
  customerReference?: string;
  subject?: string;
  description?: string;
  currency?: string;
  pricingFormat?: QuotationPricingFormat;
  isTurnkeyPackage?: boolean;
  turnkeyPackage?: Record<string, any>;
  materialSpecScheduleId?: string;
  divisionDetails?: Record<string, any>;
  taxMode?: TaxMode;
  gstRate?: number;
  roundOffEnabled?: boolean;
  overallDiscountType?: DiscountType;
  overallDiscountValue?: number;
  transportationCost?: number;
  otherCharges?: number;
  advancePercent?: number;
  advanceAmountOverride?: number | null;
  paymentSchedule?: any[];
  internalTransportCost?: number;
  overheadCost?: number;
  contingencyCost?: number;
  scopeSections?: Record<string, string>;
  customClauses?: Array<{ title: string; content: string }>;
  followUpDate?: string;
  followUpNotes?: string;
  sections?: QuotationSectionInput[];
  items: QuotationItemInput[];
}

@Injectable()
export class QuotationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  hasCostingAccess(user: AuthUser): boolean {
    return (
      user.isSuperAdmin ||
      (user.permissions || []).includes(Permission.QUOTATIONS_COSTING_READ)
    );
  }

  sanitizeQuotationForViewer(q: any, allowInternalCosting: boolean) {
    if (!q || allowInternalCosting) return q;
    const {
      internalMaterialCost: _m,
      internalLabourCost: _l,
      internalEquipmentCost: _e,
      internalTransportCost: _t,
      overheadCost: _o,
      contingencyCost: _c,
      estimatedTotalCost: _etc,
      expectedProfitAmount: _pa,
      expectedProfitMargin: _pm,
      actualProjectCosting: _apc,
      turnkeyPackage,
      ...rest
    } = q;
    const sanitizedTurnkey =
      turnkeyPackage && typeof turnkeyPackage === 'object'
        ? (() => {
            const { internalBreakdown: _ib, ...tkRest } = turnkeyPackage as Record<string, any>;
            return tkRest;
          })()
        : turnkeyPackage;
    return {
      ...rest,
      turnkeyPackage: sanitizedTurnkey,
      items: Array.isArray(q.items)
        ? q.items.map((it: any) => {
            const {
              internalMaterialCost: _im,
              internalLabourCost: _il,
              internalEquipmentCost: _ie,
              ...itemRest
            } = it;
            return itemRest;
          })
        : q.items,
    };
  }

  private async getCustomerFilterIfCustomerRole(companyId: string, user: AuthUser) {
    if (user.roleName === 'CUSTOMER') {
      const userRec = await this.prisma.user.findUnique({ where: { id: user.userId } });
      if (!userRec) return { customerId: '__none__' };
      const matchingCustomers = await this.prisma.customer.findMany({
        where: {
          companyId,
          OR: [
            { email: userRec.email },
            ...(userRec.phone ? [{ phone: userRec.phone }] : []),
          ],
        },
        select: { id: true },
      });
      if (matchingCustomers.length === 0) {
        return { customerId: '__none__' };
      }
      return { customerId: { in: matchingCustomers.map((c) => c.id) } };
    }
    return {};
  }

  private toCustomerSnapshot(customer: any) {
    return {
      id: customer.id,
      code: customer.code,
      name: customer.name,
      customerType: customer.customerType,
      companyName: customer.companyName,
      contactPerson: customer.contactPerson,
      phone: customer.phone,
      whatsappPhone: customer.whatsappPhone,
      email: customer.email,
      gstin: customer.gstin,
      pan: customer.pan,
      stateCode: customer.stateCode,
      billingAddress: customer.billingAddress || customer.address,
      siteAddress: customer.siteAddress || customer.address,
      city: customer.city,
      pinCode: customer.pinCode,
      country: customer.country,
      notes: customer.notes,
      additionalContacts: customer.additionalContacts,
      additionalAddresses: customer.additionalAddresses,
    };
  }

  private async nextDocumentNumber(
    companyId: string,
    docMode: QuotationDocMode,
    prefixOverride?: string,
  ): Promise<string> {
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    const basePrefix =
      docMode === QuotationDocMode.ESTIMATE
        ? 'EST'
        : (prefixOverride || company?.quotationPrefix || 'QTN').toUpperCase();
    const year = new Date().getFullYear();
    const prefixPattern = `${basePrefix}-${year}-`;
    const count = await this.prisma.quotation.count({
      where: { companyId, quotationNumber: { startsWith: prefixPattern } },
    });
    for (let i = count + 1; i < count + 500; i++) {
      const candidate = `${prefixPattern}${String(i).padStart(4, '0')}`;
      const exists = await this.prisma.quotation.findUnique({
        where: { companyId_quotationNumber: { companyId, quotationNumber: candidate } },
      });
      if (!exists) return candidate;
    }
    return `${prefixPattern}${Date.now().toString().slice(-5)}`;
  }

  async getDashboard(companyId: string, user: AuthUser) {
    const custFilter = await this.getCustomerFilterIfCustomerRole(companyId, user);
    const all = await this.prisma.quotation.findMany({
      where: { companyId, ...custFilter },
      include: {
        customer: { select: { id: true, name: true, phone: true, companyName: true } },
      },
      orderBy: { quotationDate: 'desc' },
    });

    const totalQuotations = all.length;
    const draftCount = all.filter((q) => q.status === 'DRAFT' || q.status === 'PENDING_REVIEW').length;
    const sentCount = all.filter((q) => q.status === 'SENT').length;
    const approvedCount = all.filter((q) => q.status === 'ACCEPTED').length;
    const rejectedCount = all.filter((q) => q.status === 'REJECTED').length;
    const expiredCount = all.filter((q) => q.status === 'EXPIRED').length;
    const revisedCount = all.filter((q) => q.status === 'REVISED' || q.versionNumber > 1).length;
    const pendingCustomerApprovalCount = all.filter((q) =>
      ['SENT', 'VIEWED', 'UNDER_NEGOTIATION'].includes(q.status),
    ).length;

    const totalQuotedValue = roundMoney(all.reduce((s, q) => s + Number(q.grandTotal), 0));
    const totalApprovedValue = roundMoney(
      all
        .filter((q) => q.status === 'ACCEPTED')
        .reduce((s, q) => s + Number(q.grandTotal), 0),
    );
    const decidedBase = approvedCount + rejectedCount + pendingCustomerApprovalCount;
    const conversionRate =
      decidedBase > 0 ? roundMoney((approvedCount / decidedBase) * 100) : 0;

    // Monthly performance map (last 6-12 months present)
    const monthlyMap = new Map<
      string,
      { month: string; count: number; quotedValue: number; approvedCount: number; approvedValue: number }
    >();
    for (const q of all) {
      const mKey = q.quotationDate.toISOString().slice(0, 7);
      const entry = monthlyMap.get(mKey) || {
        month: mKey,
        count: 0,
        quotedValue: 0,
        approvedCount: 0,
        approvedValue: 0,
      };
      entry.count += 1;
      entry.quotedValue = roundMoney(entry.quotedValue + Number(q.grandTotal));
      if (q.status === 'ACCEPTED') {
        entry.approvedCount += 1;
        entry.approvedValue = roundMoney(entry.approvedValue + Number(q.grandTotal));
      }
      monthlyMap.set(mKey, entry);
    }

    const byDivision = (['HANDYMAN', 'NEW_CONSTRUCTION', 'RENOVATION'] as BusinessDivision[]).map(
      (div) => {
        const rows = all.filter((q) => q.division === div);
        return {
          division: div,
          count: rows.length,
          quotedValue: roundMoney(rows.reduce((s, r) => s + Number(r.grandTotal), 0)),
          approvedValue: roundMoney(
            rows.filter((r) => r.status === 'ACCEPTED').reduce((s, r) => s + Number(r.grandTotal), 0),
          ),
        };
      },
    );

    const followUpsDue = all
      .filter((q) => q.followUpDate || ['SENT', 'VIEWED', 'UNDER_NEGOTIATION'].includes(q.status))
      .slice(0, 15)
      .map((q) => ({
        id: q.id,
        quotationNumber: q.quotationNumber,
        projectName: q.projectName,
        division: q.division,
        status: q.status,
        grandTotal: Number(q.grandTotal),
        followUpDate: q.followUpDate,
        followUpNotes: q.followUpNotes,
        customer: q.customer,
      }));

    return {
      stats: {
        totalQuotations,
        draftCount,
        sentCount,
        approvedCount,
        rejectedCount,
        expiredCount,
        revisedCount,
        pendingCustomerApprovalCount,
        totalQuotedValue,
        totalApprovedValue,
        conversionRate,
      },
      monthlyPerformance: Array.from(monthlyMap.values()).sort((a, b) =>
        a.month.localeCompare(b.month),
      ),
      byDivision,
      followUpsDue,
      recentQuotations: all.slice(0, 8),
    };
  }

  async getImportSources(companyId: string) {
    const [materials, serviceCatalog, labourWorkers, projects, clientMaterialSchedules] = await Promise.all([
      this.prisma.material.findMany({
        where: { companyId, isActive: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.serviceCatalogItem.findMany({
        where: { companyId, isActive: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.labourWorker.findMany({
        where: { companyId, isActive: true },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.project.findMany({
        where: { companyId },
        include: {
          renovationScopes: true,
          customer: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.clientMaterialSchedule.findMany({
        where: { companyId },
        include: {
          customer: { select: { id: true, name: true } },
          project: { select: { id: true, code: true, name: true } },
          items: { orderBy: [{ stageOrder: 'asc' }, { sortOrder: 'asc' }] },
        },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    return {
      materials: materials.map((m) => ({
        id: m.id,
        code: m.sku,
        name: m.name,
        category: m.category,
        unit: m.uom,
        rate: Number(m.standardRate),
        gstRate: Number(m.gstRate),
      })),
      serviceCatalog: serviceCatalog.map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        category: s.category,
        description: `${s.category} — ${s.name}`,
        rate: Number(s.baseFee),
      })),
      labourRates: labourWorkers.map((w) => ({
        id: w.id,
        code: w.code,
        fullName: w.fullName,
        skillType: w.trade,
        wageModel: w.wageModel,
        rate: Number(w.baseRate),
        unit:
          w.wageModel === 'HOURLY'
            ? 'Hour'
            : w.wageModel === 'PIECE_RATE'
              ? 'Nos.'
              : 'Day',
      })),
      boqSources: projects.map((p) => ({
        projectId: p.id,
        code: p.code,
        name: p.name,
        category: p.projectCategory,
        customerName: p.customer?.name || p.clientName,
        items: p.renovationScopes.map((r) => ({
          id: r.id,
          areaZone: r.areaZone,
          workCategory: r.workCategory,
          description: r.description,
          unit: r.uom,
          quantity: Number(r.estimatedQty),
          rate: Number(r.estimatedRate),
        })),
      })),
      clientMaterialSchedules,
    };
  }

  async listQuotations(
    companyId: string,
    user: AuthUser,
    filters: {
      status?: QuotationLifecycleStatus;
      division?: BusinessDivision;
      docMode?: QuotationDocMode;
      revisedOnly?: boolean;
      search?: string;
    },
  ) {
    const custFilter = await this.getCustomerFilterIfCustomerRole(companyId, user);
    const rows = await this.prisma.quotation.findMany({
      where: {
        companyId,
        ...custFilter,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.division ? { division: filters.division } : {}),
        ...(filters.docMode ? { docMode: filters.docMode } : {}),
        ...(filters.revisedOnly
          ? { OR: [{ status: 'REVISED' }, { versionNumber: { gt: 1 } }] }
          : {}),
        ...(filters.search
          ? {
              OR: [
                { quotationNumber: { contains: filters.search, mode: 'insensitive' } },
                { projectName: { contains: filters.search, mode: 'insensitive' } },
                { subject: { contains: filters.search, mode: 'insensitive' } },
                { customer: { name: { contains: filters.search, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        customer: { select: { id: true, code: true, name: true, companyName: true, phone: true, gstin: true } },
        preparedBy: { select: { id: true, fullName: true } },
        salesperson: { select: { id: true, fullName: true } },
        convertedProject: { select: { id: true, code: true, name: true, projectCategory: true } },
        convertedBooking: { select: { id: true, bookingNumber: true, jobCode: true, title: true } },
        _count: { select: { items: true, versions: true, attachments: true, approvals: true } },
      },
      orderBy: [{ quotationDate: 'desc' }, { createdAt: 'desc' }],
    });

    const allowCosting = this.hasCostingAccess(user);
    return rows.map((r) => this.sanitizeQuotationForViewer(r, allowCosting));
  }

  async getQuotationById(companyId: string, user: AuthUser, id: string) {
    const custFilter = await this.getCustomerFilterIfCustomerRole(companyId, user);
    const q = await this.prisma.quotation.findFirst({
      where: { id, companyId, ...custFilter },
      include: {
        company: true,
        customer: true,
        preparedBy: { select: { id: true, fullName: true, email: true } },
        salesperson: { select: { id: true, fullName: true, email: true } },
        sections: { orderBy: { sortOrder: 'asc' } },
        items: { orderBy: { sortOrder: 'asc' } },
        versions: { orderBy: { versionNumber: 'desc' } },
        terms: { orderBy: { sortOrder: 'asc' } },
        attachments: { orderBy: { createdAt: 'desc' } },
        approvals: { orderBy: { decidedAt: 'desc' } },
        activityLogs: { orderBy: { createdAt: 'desc' }, take: 50 },
        convertedProject: { select: { id: true, code: true, name: true, projectCategory: true, status: true } },
        convertedBooking: { select: { id: true, bookingNumber: true, jobCode: true, title: true, status: true } },
        materialSpecSchedule: {
          include: {
            items: { orderBy: [{ stageOrder: 'asc' }, { sortOrder: 'asc' }] },
          },
        },
      },
    });

    if (!q) {
      throw new NotFoundException('Quotation / Estimate not found');
    }

    const allowCosting = this.hasCostingAccess(user);
    let actualProjectCosting: any = null;
    if (allowCosting && q.convertedProjectId) {
      const [purchases, labourPays, siteExps] = await Promise.all([
        this.prisma.materialPurchaseInvoice.findMany({
          where: { companyId, projectId: q.convertedProjectId },
          select: { totalAmount: true },
        }),
        this.prisma.labourPayment.findMany({
          where: { companyId, projectId: q.convertedProjectId },
          select: { amount: true },
        }),
        this.prisma.siteExpense.findMany({
          where: { companyId, projectId: q.convertedProjectId, status: { not: 'REVERSED' } },
          select: { category: true, amount: true },
        }),
      ]);
      const actualMaterialCost = roundMoney(purchases.reduce((s, x) => s + Number(x.totalAmount || 0), 0));
      const actualLabourCost = roundMoney(labourPays.reduce((s, x) => s + Number(x.amount || 0), 0));
      const contractorPayments = roundMoney(
        siteExps.filter((x) => x.category === 'CONTRACTOR').reduce((s, x) => s + Number(x.amount || 0), 0),
      );
      const otherExpenses = roundMoney(
        siteExps.filter((x) => x.category !== 'CONTRACTOR').reduce((s, x) => s + Number(x.amount || 0), 0),
      );
      const totalActualProjectCost = roundMoney(
        actualMaterialCost + actualLabourCost + contractorPayments + otherExpenses,
      );
      const actualProfit = roundMoney(Number(q.taxableAmount || q.grandTotal) - totalActualProjectCost);
      actualProjectCosting = {
        actualMaterialCost,
        actualLabourCost,
        contractorPayments,
        otherExpenses,
        totalActualProjectCost,
        actualProfit,
      };
    }

    return this.sanitizeQuotationForViewer({ ...q, actualProjectCosting }, allowCosting);
  }

  private async validateTurnkeyInputs(
    companyId: string,
    dto: SaveQuotationDto,
    calc: { estimatedTotalCost: number; taxableAmount: number; expectedProfitAmount: number; expectedProfitMargin: number },
  ) {
    const isTurnkey = Boolean(dto.isTurnkeyPackage || dto.pricingFormat === QuotationPricingFormat.TURNKEY_SQFT);
    if (isTurnkey && Array.isArray(dto.paymentSchedule) && dto.paymentSchedule.length > 0) {
      const pctSum = roundMoney(
        dto.paymentSchedule.reduce((s: number, m: any) => s + Number(m?.percent || 0), 0),
      );
      if (Math.abs(pctSum - 100) > 0.05) {
        throw new BadRequestException(
          `Turnkey payment milestone percentages must total 100% (currently ${pctSum}%).`,
        );
      }
    }
    if (dto.materialSpecScheduleId) {
      const spec = await this.prisma.clientMaterialSchedule.findFirst({
        where: { id: dto.materialSpecScheduleId, companyId },
        select: { id: true },
      });
      if (!spec) throw new BadRequestException('Selected Client Material Specification Schedule not found');
    }

    let estimatedTotalCost = calc.estimatedTotalCost;
    let expectedProfitAmount = calc.expectedProfitAmount;
    let expectedProfitMargin = calc.expectedProfitMargin;
    const ib = (dto.turnkeyPackage as any)?.internalBreakdown;
    if (isTurnkey && ib && typeof ib === 'object') {
      const headSum = roundMoney(
        Number(ib.materialCost || 0) +
          Number(ib.labourCost || 0) +
          Number(ib.electricalCost || 0) +
          Number(ib.plumbingCost || 0) +
          Number(ib.flooringCost || 0) +
          Number(ib.doorsWindowsCost || 0) +
          Number(ib.finishingCost || 0) +
          Number(ib.contractorPayments || 0) +
          Number(ib.otherExpenses || 0) +
          Number(dto.overheadCost || 0) +
          Number(dto.contingencyCost || 0),
      );
      if (headSum > 0) {
        estimatedTotalCost = headSum;
        expectedProfitAmount = roundMoney(calc.taxableAmount - estimatedTotalCost);
        expectedProfitMargin =
          calc.taxableAmount > 0 ? roundMoney((expectedProfitAmount / calc.taxableAmount) * 100) : 0;
      }
    }

    return {
      isTurnkey,
      estimatedTotalCost,
      expectedProfitAmount,
      expectedProfitMargin,
    };
  }

  private async resolveOrCreateCustomer(
    companyId: string,
    actorUserId: string,
    dto: SaveQuotationDto,
  ) {
    if (dto.customerId) {
      const cust = await this.prisma.customer.findFirst({
        where: { id: dto.customerId, companyId },
      });
      if (!cust) throw new BadRequestException('Selected customer not found in company');
      return cust;
    }

    if (!dto.newCustomer?.name?.trim()) {
      throw new BadRequestException('Select an existing customer or provide new customer details');
    }

    const nc = dto.newCustomer;
    const count = await this.prisma.customer.count({ where: { companyId } });
    const code = (nc.code?.trim() || `CUS-${String(count + 1).padStart(4, '0')}`).toUpperCase();

    const created = await this.prisma.customer.create({
      data: {
        companyId,
        code,
        name: nc.name.trim(),
        customerType: nc.customerType ?? CustomerType.INDIVIDUAL,
        companyName: nc.companyName?.trim() || null,
        contactPerson: nc.contactPerson?.trim() || null,
        phone: nc.phone?.trim() || null,
        whatsappPhone: nc.whatsappPhone?.trim() || null,
        email: nc.email?.trim() || null,
        gstin: nc.gstin?.trim().toUpperCase() || null,
        pan: nc.pan?.trim().toUpperCase() || null,
        stateCode: nc.stateCode?.trim() || '27',
        address: nc.billingAddress?.trim() || nc.siteAddress?.trim() || null,
        billingAddress: nc.billingAddress?.trim() || null,
        siteAddress: nc.siteAddress?.trim() || null,
        city: nc.city?.trim() || null,
        pinCode: nc.pinCode?.trim() || null,
        country: nc.country?.trim() || 'India',
        notes: nc.notes?.trim() || null,
        additionalContacts: (nc.additionalContacts ?? []) as any,
        additionalAddresses: (nc.additionalAddresses ?? []) as any,
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Customer',
      entityId: created.id,
      action: 'CREATED_FROM_QUOTATION',
      afterData: created,
    });

    return created;
  }

  async createQuotation(companyId: string, user: AuthUser, dto: SaveQuotationDto) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('At least one line item is required');
    }

    // Salesperson pricing guard: cap overall discount at 25% unless user holds APPROVE_INTERNAL
    if (
      user.roleName === 'SALESPERSON' &&
      !(user.permissions || []).includes(Permission.QUOTATIONS_APPROVE_INTERNAL) &&
      dto.overallDiscountType === DiscountType.PERCENT &&
      Number(dto.overallDiscountValue ?? 0) > 25
    ) {
      throw new ForbiddenException('Salesperson discount limit (max 25%) exceeded');
    }

    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundException('Company not found');

    const customer = await this.resolveOrCreateCustomer(companyId, user.userId, dto);
    const docMode = dto.docMode ?? QuotationDocMode.QUOTATION;
    const quotationNumber = await this.nextDocumentNumber(companyId, docMode);
    const gstRate =
      dto.gstRate !== undefined && dto.gstRate !== null
        ? Number(dto.gstRate)
        : Number(company.defaultGstRate ?? 18);

    const calc = calculateQuotationTotals(dto.items, {
      defaultGstRate: gstRate,
      taxMode: dto.taxMode ?? TaxMode.EXCLUSIVE,
      companyStateCode: company.stateCode,
      customerStateCode: customer.stateCode,
      transportationCost: dto.transportationCost,
      otherCharges: dto.otherCharges,
      overallDiscountType: dto.overallDiscountType ?? DiscountType.FIXED,
      overallDiscountValue: dto.overallDiscountValue ?? 0,
      roundOffEnabled: dto.roundOffEnabled !== false,
      advancePercent: dto.advancePercent ?? 0,
      advanceAmountOverride: dto.advanceAmountOverride ?? null,
      internalTransportCost: dto.internalTransportCost,
      overheadCost: dto.overheadCost,
      contingencyCost: dto.contingencyCost,
    });

    const tkCheck = await this.validateTurnkeyInputs(companyId, dto, calc);

    const userRec = await this.prisma.user.findUnique({
      where: { id: user.userId },
      select: { fullName: true },
    });

    const customerSnapshot = this.toCustomerSnapshot(customer);

    const created = await this.prisma.$transaction(async (tx) => {
      const quotation = await tx.quotation.create({
        data: {
          companyId,
          quotationNumber,
          docMode,
          division: dto.division,
          status: QuotationLifecycleStatus.DRAFT,
          quotationDate: new Date(`${dto.quotationDate.slice(0, 10)}T00:00:00.000Z`),
          validUntil: dto.validUntil
            ? new Date(`${dto.validUntil.slice(0, 10)}T00:00:00.000Z`)
            : null,
          referenceNumber: dto.referenceNumber?.trim() || null,
          preparedById: user.userId,
          salespersonId: dto.salespersonId || user.userId,
          customerId: customer.id,
          customerSnapshot: customerSnapshot as any,
          projectName: dto.projectName.trim(),
          projectLocation:
            dto.projectLocation?.trim() || customer.siteAddress || customer.address || null,
          customerReference: dto.customerReference?.trim() || null,
          subject: dto.subject?.trim() || `${dto.projectName.trim()} — ${dto.division} ${docMode}`,
          description: dto.description?.trim() || null,
          currency: dto.currency || company.currency || 'INR',
          pricingFormat: dto.pricingFormat ?? QuotationPricingFormat.DETAILED,
          isTurnkeyPackage: tkCheck.isTurnkey,
          turnkeyPackage: (dto.turnkeyPackage ?? {}) as any,
          materialSpecScheduleId: dto.materialSpecScheduleId || null,
          divisionDetails: (dto.divisionDetails ?? {}) as any,
          taxMode: dto.taxMode ?? TaxMode.EXCLUSIVE,
          gstRate,
          roundOffEnabled: dto.roundOffEnabled !== false,
          roundOffAmount: calc.roundOffAmount,
          overallDiscountType: dto.overallDiscountType ?? DiscountType.FIXED,
          overallDiscountValue: dto.overallDiscountValue ?? 0,
          overallDiscountAmount: calc.overallDiscountAmount,
          totalMaterialCost: calc.totalMaterialCost,
          totalLabourCost: calc.totalLabourCost,
          totalEquipmentCost: calc.totalEquipmentCost,
          transportationCost: calc.transportationCost,
          otherCharges: calc.otherCharges,
          subtotal: calc.subtotal,
          itemDiscountTotal: calc.itemDiscountTotal,
          taxableAmount: calc.taxableAmount,
          cgstAmount: calc.cgstAmount,
          sgstAmount: calc.sgstAmount,
          igstAmount: calc.igstAmount,
          totalTax: calc.totalTax,
          grandTotal: calc.grandTotal,
          advancePercent: dto.advancePercent ?? 0,
          advanceAmount: calc.advanceAmount,
          balanceAmount: calc.balanceAmount,
          paymentSchedule: (dto.paymentSchedule ?? []) as any,
          internalMaterialCost: calc.internalMaterialCost,
          internalLabourCost: calc.internalLabourCost,
          internalEquipmentCost: calc.internalEquipmentCost,
          internalTransportCost: calc.internalTransportCost,
          overheadCost: calc.overheadCost,
          contingencyCost: calc.contingencyCost,
          estimatedTotalCost: tkCheck.estimatedTotalCost,
          expectedProfitAmount: tkCheck.expectedProfitAmount,
          expectedProfitMargin: tkCheck.expectedProfitMargin,
          scopeSections: (dto.scopeSections ?? {}) as any,
          customClauses: (dto.customClauses ?? []) as any,
          followUpDate: dto.followUpDate
            ? new Date(`${dto.followUpDate.slice(0, 10)}T00:00:00.000Z`)
            : null,
          followUpNotes: dto.followUpNotes?.trim() || null,
        },
      });

      // Create sections & resolve section mapping
      const sectionIdMap = new Map<string, string>();
      const sectionInputs = dto.sections ?? [];
      for (let i = 0; i < sectionInputs.length; i++) {
        const s = sectionInputs[i];
        const sec = await tx.quotationSection.create({
          data: {
            companyId,
            quotationId: quotation.id,
            title: s.title.trim(),
            roomName: s.roomName?.trim() || null,
            sectionType: s.sectionType || (s.roomName ? 'ROOM' : 'WORK'),
            sortOrder: s.sortOrder ?? i + 1,
            notes: s.notes?.trim() || null,
            subtotal: 0,
          },
        });
        if (s.tempId) sectionIdMap.set(s.tempId, sec.id);
        sectionIdMap.set(s.title.trim().toLowerCase(), sec.id);
      }

      const sectionTotals = new Map<string, number>();

      for (let i = 0; i < dto.items.length; i++) {
        const raw = dto.items[i];
        const out = calc.items[i];
        let resolvedSectionId: string | null = null;
        if (raw.sectionTempId && sectionIdMap.has(raw.sectionTempId)) {
          resolvedSectionId = sectionIdMap.get(raw.sectionTempId)!;
        } else if (raw.sectionTitle) {
          const key = raw.sectionTitle.trim().toLowerCase();
          if (sectionIdMap.has(key)) {
            resolvedSectionId = sectionIdMap.get(key)!;
          } else {
            const newSec = await tx.quotationSection.create({
              data: {
                companyId,
                quotationId: quotation.id,
                title: raw.sectionTitle.trim(),
                roomName: raw.roomName?.trim() || null,
                sectionType: raw.roomName ? 'ROOM' : 'WORK',
                sortOrder: sectionIdMap.size + 1,
              },
            });
            sectionIdMap.set(key, newSec.id);
            resolvedSectionId = newSec.id;
          }
        }

        if (resolvedSectionId) {
          sectionTotals.set(
            resolvedSectionId,
            roundMoney((sectionTotals.get(resolvedSectionId) ?? 0) + out.finalAmount),
          );
        }

        await tx.quotationItem.create({
          data: {
            companyId,
            quotationId: quotation.id,
            sectionId: resolvedSectionId,
            srNo: i + 1,
            workCategory: raw.workCategory?.trim() || 'General',
            itemCode: raw.itemCode?.trim() || null,
            description: raw.description.trim(),
            specifications: raw.specifications?.trim() || null,
            brandMaterial: raw.brandMaterial?.trim() || null,
            sizeDimensions: raw.sizeDimensions?.trim() || null,
            unit: raw.unit || 'Nos.',
            customUnit: raw.customUnit?.trim() || null,
            quantity: raw.quantity,
            materialRate: raw.materialRate ?? 0,
            labourRate: raw.labourRate ?? 0,
            equipmentRate: raw.equipmentRate ?? 0,
            unitRate: out.unitRate,
            lineTotal: out.lineTotal,
            discountType: raw.discountType ?? DiscountType.FIXED,
            discountValue: raw.discountValue ?? 0,
            discountAmount: out.discountAmount,
            taxRate: raw.taxRate ?? null,
            taxAmount: out.taxAmount,
            finalAmount: out.finalAmount,
            internalMaterialCost: raw.internalMaterialCost ?? raw.materialRate ?? 0,
            internalLabourCost: raw.internalLabourCost ?? raw.labourRate ?? 0,
            internalEquipmentCost: raw.internalEquipmentCost ?? raw.equipmentRate ?? 0,
            warrantyText: raw.warrantyText?.trim() || null,
            existingCondition: raw.existingCondition?.trim() || null,
            proposedWork: raw.proposedWork?.trim() || null,
            colorFinish: raw.colorFinish?.trim() || null,
            notes: raw.notes?.trim() || null,
            materialId: raw.materialId || null,
            sourceBoqRef: raw.sourceBoqRef || null,
            sortOrder: i + 1,
          },
        });
      }

      for (const [secId, sub] of sectionTotals.entries()) {
        await tx.quotationSection.update({
          where: { id: secId },
          data: { subtotal: sub },
        });
      }

      await tx.quotationActivityLog.create({
        data: {
          companyId,
          quotationId: quotation.id,
          actorUserId: user.userId,
          actorName: userRec?.fullName || 'User',
          action: 'CREATED',
          details: `${docMode} ${quotationNumber} created for ${dto.projectName} (${dto.division})`,
          metadata: { grandTotal: calc.grandTotal, itemCount: dto.items.length } as any,
        },
      });

      return quotation;
    });

    await this.audit.log({
      companyId,
      actorUserId: user.userId,
      entityType: 'Quotation',
      entityId: created.id,
      action: 'CREATED',
      afterData: { quotationNumber: created.quotationNumber, grandTotal: created.grandTotal },
    });

    return this.getQuotationById(companyId, user, created.id);
  }

  async updateQuotation(
    companyId: string,
    user: AuthUser,
    id: string,
    dto: SaveQuotationDto,
  ) {
    const existing = await this.prisma.quotation.findFirst({
      where: { id, companyId },
      include: { items: true, sections: true },
    });
    if (!existing) throw new NotFoundException('Quotation not found');

    if (existing.status === QuotationLifecycleStatus.ACCEPTED) {
      throw new BadRequestException(
        'Cannot silently overwrite an ACCEPTED quotation. Create a Revision (V2+) instead.',
      );
    }

    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('At least one line item is required');
    }

    if (
      user.roleName === 'SALESPERSON' &&
      !(user.permissions || []).includes(Permission.QUOTATIONS_APPROVE_INTERNAL) &&
      dto.overallDiscountType === DiscountType.PERCENT &&
      Number(dto.overallDiscountValue ?? 0) > 25
    ) {
      throw new ForbiddenException('Salesperson discount limit (max 25%) exceeded');
    }

    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundException('Company not found');

    const customer = await this.resolveOrCreateCustomer(companyId, user.userId, dto);
    const gstRate =
      dto.gstRate !== undefined && dto.gstRate !== null
        ? Number(dto.gstRate)
        : Number(existing.gstRate ?? company.defaultGstRate ?? 18);

    const calc = calculateQuotationTotals(dto.items, {
      defaultGstRate: gstRate,
      taxMode: dto.taxMode ?? existing.taxMode,
      companyStateCode: company.stateCode,
      customerStateCode: customer.stateCode,
      transportationCost: dto.transportationCost,
      otherCharges: dto.otherCharges,
      overallDiscountType: dto.overallDiscountType ?? existing.overallDiscountType,
      overallDiscountValue: dto.overallDiscountValue ?? Number(existing.overallDiscountValue),
      roundOffEnabled: dto.roundOffEnabled !== false,
      advancePercent: dto.advancePercent ?? Number(existing.advancePercent),
      advanceAmountOverride: dto.advanceAmountOverride ?? null,
      internalTransportCost: dto.internalTransportCost,
      overheadCost: dto.overheadCost,
      contingencyCost: dto.contingencyCost,
    });

    const tkCheck = await this.validateTurnkeyInputs(companyId, dto, calc);

    const userRec = await this.prisma.user.findUnique({
      where: { id: user.userId },
      select: { fullName: true },
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.quotationItem.deleteMany({ where: { quotationId: id, companyId } });
      await tx.quotationSection.deleteMany({ where: { quotationId: id, companyId } });

      await tx.quotation.update({
        where: { id },
        data: {
          docMode: dto.docMode ?? existing.docMode,
          division: dto.division,
          quotationDate: new Date(`${dto.quotationDate.slice(0, 10)}T00:00:00.000Z`),
          validUntil: dto.validUntil
            ? new Date(`${dto.validUntil.slice(0, 10)}T00:00:00.000Z`)
            : null,
          referenceNumber: dto.referenceNumber?.trim() || null,
          salespersonId: dto.salespersonId || existing.salespersonId,
          customerId: customer.id,
          customerSnapshot: this.toCustomerSnapshot(customer) as any,
          projectName: dto.projectName.trim(),
          projectLocation:
            dto.projectLocation?.trim() || customer.siteAddress || customer.address || null,
          customerReference: dto.customerReference?.trim() || null,
          subject: dto.subject?.trim() || existing.subject,
          description: dto.description?.trim() || null,
          currency: dto.currency || existing.currency,
          pricingFormat: dto.pricingFormat ?? existing.pricingFormat,
          isTurnkeyPackage: tkCheck.isTurnkey,
          turnkeyPackage: (dto.turnkeyPackage ?? existing.turnkeyPackage ?? {}) as any,
          materialSpecScheduleId:
            dto.materialSpecScheduleId !== undefined
              ? dto.materialSpecScheduleId || null
              : existing.materialSpecScheduleId,
          divisionDetails: (dto.divisionDetails ?? existing.divisionDetails) as any,
          taxMode: dto.taxMode ?? existing.taxMode,
          gstRate,
          roundOffEnabled: dto.roundOffEnabled !== false,
          roundOffAmount: calc.roundOffAmount,
          overallDiscountType: dto.overallDiscountType ?? existing.overallDiscountType,
          overallDiscountValue: dto.overallDiscountValue ?? 0,
          overallDiscountAmount: calc.overallDiscountAmount,
          totalMaterialCost: calc.totalMaterialCost,
          totalLabourCost: calc.totalLabourCost,
          totalEquipmentCost: calc.totalEquipmentCost,
          transportationCost: calc.transportationCost,
          otherCharges: calc.otherCharges,
          subtotal: calc.subtotal,
          itemDiscountTotal: calc.itemDiscountTotal,
          taxableAmount: calc.taxableAmount,
          cgstAmount: calc.cgstAmount,
          sgstAmount: calc.sgstAmount,
          igstAmount: calc.igstAmount,
          totalTax: calc.totalTax,
          grandTotal: calc.grandTotal,
          advancePercent: dto.advancePercent ?? Number(existing.advancePercent),
          advanceAmount: calc.advanceAmount,
          balanceAmount: calc.balanceAmount,
          paymentSchedule: (dto.paymentSchedule ?? existing.paymentSchedule) as any,
          internalMaterialCost: calc.internalMaterialCost,
          internalLabourCost: calc.internalLabourCost,
          internalEquipmentCost: calc.internalEquipmentCost,
          internalTransportCost: calc.internalTransportCost,
          overheadCost: calc.overheadCost,
          contingencyCost: calc.contingencyCost,
          estimatedTotalCost: tkCheck.estimatedTotalCost,
          expectedProfitAmount: tkCheck.expectedProfitAmount,
          expectedProfitMargin: tkCheck.expectedProfitMargin,
          scopeSections: (dto.scopeSections ?? existing.scopeSections) as any,
          customClauses: (dto.customClauses ?? existing.customClauses) as any,
          followUpDate: dto.followUpDate
            ? new Date(`${dto.followUpDate.slice(0, 10)}T00:00:00.000Z`)
            : null,
          followUpNotes: dto.followUpNotes?.trim() || null,
        },
      });

      const sectionIdMap = new Map<string, string>();
      const sectionInputs = dto.sections ?? [];
      for (let i = 0; i < sectionInputs.length; i++) {
        const s = sectionInputs[i];
        const sec = await tx.quotationSection.create({
          data: {
            companyId,
            quotationId: id,
            title: s.title.trim(),
            roomName: s.roomName?.trim() || null,
            sectionType: s.sectionType || (s.roomName ? 'ROOM' : 'WORK'),
            sortOrder: s.sortOrder ?? i + 1,
            notes: s.notes?.trim() || null,
          },
        });
        if (s.tempId) sectionIdMap.set(s.tempId, sec.id);
        sectionIdMap.set(s.title.trim().toLowerCase(), sec.id);
      }

      const sectionTotals = new Map<string, number>();

      for (let i = 0; i < dto.items.length; i++) {
        const raw = dto.items[i];
        const out = calc.items[i];
        let resolvedSectionId: string | null = null;
        if (raw.sectionTempId && sectionIdMap.has(raw.sectionTempId)) {
          resolvedSectionId = sectionIdMap.get(raw.sectionTempId)!;
        } else if (raw.sectionTitle) {
          const key = raw.sectionTitle.trim().toLowerCase();
          if (sectionIdMap.has(key)) {
            resolvedSectionId = sectionIdMap.get(key)!;
          } else {
            const newSec = await tx.quotationSection.create({
              data: {
                companyId,
                quotationId: id,
                title: raw.sectionTitle.trim(),
                roomName: raw.roomName?.trim() || null,
                sectionType: raw.roomName ? 'ROOM' : 'WORK',
                sortOrder: sectionIdMap.size + 1,
              },
            });
            sectionIdMap.set(key, newSec.id);
            resolvedSectionId = newSec.id;
          }
        }
        if (resolvedSectionId) {
          sectionTotals.set(
            resolvedSectionId,
            roundMoney((sectionTotals.get(resolvedSectionId) ?? 0) + out.finalAmount),
          );
        }

        await tx.quotationItem.create({
          data: {
            companyId,
            quotationId: id,
            sectionId: resolvedSectionId,
            srNo: i + 1,
            workCategory: raw.workCategory?.trim() || 'General',
            itemCode: raw.itemCode?.trim() || null,
            description: raw.description.trim(),
            specifications: raw.specifications?.trim() || null,
            brandMaterial: raw.brandMaterial?.trim() || null,
            sizeDimensions: raw.sizeDimensions?.trim() || null,
            unit: raw.unit || 'Nos.',
            customUnit: raw.customUnit?.trim() || null,
            quantity: raw.quantity,
            materialRate: raw.materialRate ?? 0,
            labourRate: raw.labourRate ?? 0,
            equipmentRate: raw.equipmentRate ?? 0,
            unitRate: out.unitRate,
            lineTotal: out.lineTotal,
            discountType: raw.discountType ?? DiscountType.FIXED,
            discountValue: raw.discountValue ?? 0,
            discountAmount: out.discountAmount,
            taxRate: raw.taxRate ?? null,
            taxAmount: out.taxAmount,
            finalAmount: out.finalAmount,
            internalMaterialCost: raw.internalMaterialCost ?? raw.materialRate ?? 0,
            internalLabourCost: raw.internalLabourCost ?? raw.labourRate ?? 0,
            internalEquipmentCost: raw.internalEquipmentCost ?? raw.equipmentRate ?? 0,
            warrantyText: raw.warrantyText?.trim() || null,
            existingCondition: raw.existingCondition?.trim() || null,
            proposedWork: raw.proposedWork?.trim() || null,
            colorFinish: raw.colorFinish?.trim() || null,
            notes: raw.notes?.trim() || null,
            materialId: raw.materialId || null,
            sourceBoqRef: raw.sourceBoqRef || null,
            sortOrder: i + 1,
          },
        });
      }

      for (const [secId, sub] of sectionTotals.entries()) {
        await tx.quotationSection.update({
          where: { id: secId },
          data: { subtotal: sub },
        });
      }

      await tx.quotationActivityLog.create({
        data: {
          companyId,
          quotationId: id,
          actorUserId: user.userId,
          actorName: userRec?.fullName || 'User',
          action: 'UPDATED',
          details: `Updated items & pricing (Grand Total: Rs.${calc.grandTotal})`,
        },
      });
    });

    return this.getQuotationById(companyId, user, id);
  }

  async promoteEstimateToQuotation(companyId: string, user: AuthUser, id: string) {
    const q = await this.prisma.quotation.findFirst({ where: { id, companyId } });
    if (!q) throw new NotFoundException('Estimate not found');
    if (q.docMode === QuotationDocMode.QUOTATION) return this.getQuotationById(companyId, user, id);

    const newNumber = await this.nextDocumentNumber(companyId, QuotationDocMode.QUOTATION);
    await this.prisma.quotation.update({
      where: { id },
      data: {
        docMode: QuotationDocMode.QUOTATION,
        quotationNumber: newNumber,
        referenceNumber: q.referenceNumber || q.quotationNumber,
      },
    });
    await this.prisma.quotationActivityLog.create({
      data: {
        companyId,
        quotationId: id,
        actorUserId: user.userId,
        action: 'PROMOTED_TO_QUOTATION',
        details: `Converted Estimate ${q.quotationNumber} into Quotation ${newNumber}`,
      },
    });
    return this.getQuotationById(companyId, user, id);
  }

  async transitionStatus(
    companyId: string,
    user: AuthUser,
    id: string,
    dto: {
      action:
        | 'SUBMIT_REVIEW'
        | 'APPROVE_INTERNAL'
        | 'MARK_SENT'
        | 'MARK_EXPIRED'
        | 'SCHEDULE_FOLLOWUP';
      followUpDate?: string;
      followUpNotes?: string;
    },
  ) {
    const q = await this.prisma.quotation.findFirst({ where: { id, companyId } });
    if (!q) throw new NotFoundException('Quotation not found');

    const perms = user.permissions || [];
    if (
      dto.action === 'APPROVE_INTERNAL' &&
      !user.isSuperAdmin &&
      !perms.includes(Permission.QUOTATIONS_APPROVE_INTERNAL)
    ) {
      throw new ForbiddenException('Requires QUOTATIONS_APPROVE_INTERNAL permission');
    }
    if (
      dto.action === 'MARK_SENT' &&
      !user.isSuperAdmin &&
      !perms.includes(Permission.QUOTATIONS_SEND)
    ) {
      throw new ForbiddenException('Requires QUOTATIONS_SEND permission');
    }

    const patch: any = {};
    let logAction = dto.action;
    if (dto.action === 'SUBMIT_REVIEW') patch.status = QuotationLifecycleStatus.PENDING_REVIEW;
    if (dto.action === 'APPROVE_INTERNAL')
      patch.status = QuotationLifecycleStatus.APPROVED_INTERNALLY;
    if (dto.action === 'MARK_SENT') {
      patch.status = QuotationLifecycleStatus.SENT;
      patch.sentAt = new Date();
    }
    if (dto.action === 'MARK_EXPIRED') patch.status = QuotationLifecycleStatus.EXPIRED;
    if (dto.followUpDate !== undefined) {
      patch.followUpDate = dto.followUpDate
        ? new Date(`${dto.followUpDate.slice(0, 10)}T00:00:00.000Z`)
        : null;
    }
    if (dto.followUpNotes !== undefined) {
      patch.followUpNotes = dto.followUpNotes?.trim() || null;
    }

    await this.prisma.$transaction([
      this.prisma.quotation.update({ where: { id }, data: patch }),
      this.prisma.quotationActivityLog.create({
        data: {
          companyId,
          quotationId: id,
          actorUserId: user.userId,
          action: logAction,
          details: dto.followUpNotes || `Status updated via ${dto.action}`,
        },
      }),
    ]);

    return this.getQuotationById(companyId, user, id);
  }

  async createRevision(
    companyId: string,
    user: AuthUser,
    id: string,
    dto: { revisionReason: string; revisedItems?: QuotationItemInput[]; updatePayload?: Partial<SaveQuotationDto> },
  ) {
    if (!dto.revisionReason?.trim()) {
      throw new BadRequestException('Revision reason is required');
    }
    const existing = await this.prisma.quotation.findFirst({
      where: { id, companyId },
      include: { sections: true, items: { orderBy: { sortOrder: 'asc' } }, customer: true, company: true },
    });
    if (!existing) throw new NotFoundException('Quotation not found');

    const prevAmount = Number(existing.grandTotal);
    const snapshot = this.sanitizeQuotationForViewer(existing, true);

    const newItems = dto.revisedItems && dto.revisedItems.length > 0 ? dto.revisedItems : null;
    let newAmount = prevAmount;
    const diffSummary: any = {
      previousAmount: prevAmount,
      revisedAmount: prevAmount,
      priceDelta: 0,
      addedItems: [] as string[],
      removedItems: [] as string[],
      modifiedItems: [] as string[],
    };

    if (newItems) {
      const oldDescSet = new Map(existing.items.map((it) => [it.description.trim().toLowerCase(), it]));
      const newDescSet = new Map(newItems.map((it) => [it.description.trim().toLowerCase(), it]));
      for (const [k, v] of newDescSet.entries()) {
        if (!oldDescSet.has(k)) {
          diffSummary.addedItems.push(v.description);
        } else {
          const oldIt = oldDescSet.get(k)!;
          const oldTot = Number(oldIt.lineTotal);
          const newRate =
            Number(v.materialRate ?? 0) + Number(v.labourRate ?? 0) + Number(v.equipmentRate ?? 0) ||
            Number(v.unitRate ?? 0);
          const newTot = roundMoney(Number(v.quantity) * newRate);
          if (Math.abs(oldTot - newTot) > 0.01 || Number(oldIt.quantity) !== Number(v.quantity)) {
            diffSummary.modifiedItems.push(`${v.description}: Rs.${oldTot} -> Rs.${newTot}`);
          }
        }
      }
      for (const [k, v] of oldDescSet.entries()) {
        if (!newDescSet.has(k)) {
          diffSummary.removedItems.push(v.description);
        }
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.quotationVersion.create({
        data: {
          companyId,
          quotationId: id,
          versionNumber: existing.versionNumber,
          quotationNumber: `${existing.quotationNumber}-V${existing.versionNumber}`,
          revisionReason: dto.revisionReason.trim(),
          previousAmount: prevAmount,
          revisedAmount: prevAmount,
          diffSummary,
          snapshot: snapshot as any,
          createdById: user.userId,
        },
      });

      const nextVer = existing.versionNumber + 1;
      await tx.quotation.update({
        where: { id },
        data: {
          versionNumber: nextVer,
          status: QuotationLifecycleStatus.REVISED,
          approvedAt: null,
          rejectedAt: null,
        },
      });

      await tx.quotationActivityLog.create({
        data: {
          companyId,
          quotationId: id,
          actorUserId: user.userId,
          action: 'REVISION_CREATED',
          details: `Created V${nextVer} from V${existing.versionNumber}. Reason: ${dto.revisionReason.trim()}`,
          metadata: diffSummary,
        },
      });
    });

    // If revisedItems provided in same call, apply update & patch version revisedAmount
    if (newItems) {
      const updated = await this.updateQuotation(companyId, user, id, {
        docMode: existing.docMode,
        division: existing.division,
        quotationDate: existing.quotationDate.toISOString().slice(0, 10),
        validUntil: dto.updatePayload?.validUntil || existing.validUntil?.toISOString().slice(0, 10),
        customerId: dto.updatePayload?.customerId || existing.customerId,
        projectName: dto.updatePayload?.projectName || existing.projectName,
        projectLocation: dto.updatePayload?.projectLocation || existing.projectLocation || undefined,
        subject: dto.updatePayload?.subject || existing.subject || undefined,
        description: dto.updatePayload?.description || existing.description || undefined,
        pricingFormat: dto.updatePayload?.pricingFormat || existing.pricingFormat,
        isTurnkeyPackage: dto.updatePayload?.isTurnkeyPackage ?? existing.isTurnkeyPackage,
        turnkeyPackage: (dto.updatePayload?.turnkeyPackage ?? existing.turnkeyPackage ?? {}) as any,
        materialSpecScheduleId:
          dto.updatePayload?.materialSpecScheduleId ?? existing.materialSpecScheduleId ?? undefined,
        taxMode: dto.updatePayload?.taxMode || existing.taxMode,
        gstRate: dto.updatePayload?.gstRate ?? Number(existing.gstRate),
        overallDiscountType: dto.updatePayload?.overallDiscountType || existing.overallDiscountType,
        overallDiscountValue: dto.updatePayload?.overallDiscountValue ?? Number(existing.overallDiscountValue),
        transportationCost: dto.updatePayload?.transportationCost ?? Number(existing.transportationCost),
        otherCharges: dto.updatePayload?.otherCharges ?? Number(existing.otherCharges),
        advancePercent: dto.updatePayload?.advancePercent ?? Number(existing.advancePercent),
        sections: dto.updatePayload?.sections,
        scopeSections: dto.updatePayload?.scopeSections,
        customClauses: dto.updatePayload?.customClauses,
        divisionDetails: dto.updatePayload?.divisionDetails,
        items: newItems,
      });
      newAmount = Number(updated.grandTotal);
      diffSummary.revisedAmount = newAmount;
      diffSummary.priceDelta = roundMoney(newAmount - prevAmount);
      const latestVer = await this.prisma.quotationVersion.findFirst({
        where: { quotationId: id, companyId },
        orderBy: { createdAt: 'desc' },
      });
      if (latestVer) {
        await this.prisma.quotationVersion.update({
          where: { id: latestVer.id },
          data: { revisedAmount: newAmount, diffSummary },
        });
      }
      return updated;
    }

    return this.getQuotationById(companyId, user, id);
  }

  async recordDecision(
    companyId: string,
    quotationId: string,
    dto: {
      decision: 'ACCEPTED' | 'REJECTED' | 'UNDER_NEGOTIATION';
      customerName: string;
      customerEmail?: string;
      comments?: string;
      signatureData?: string;
      followUpDate?: string;
      followUpNotes?: string;
      ipAddress?: string;
      actorUserId?: string;
    },
  ) {
    if (!dto.customerName?.trim()) {
      throw new BadRequestException('Customer confirmation name is required');
    }
    const q = await this.prisma.quotation.findFirst({
      where: { id: quotationId, companyId },
    });
    if (!q) throw new NotFoundException('Quotation not found');

    const newStatus =
      dto.decision === 'ACCEPTED'
        ? QuotationLifecycleStatus.ACCEPTED
        : dto.decision === 'REJECTED'
          ? QuotationLifecycleStatus.REJECTED
          : QuotationLifecycleStatus.UNDER_NEGOTIATION;

    await this.prisma.$transaction(async (tx) => {
      await tx.quotationApproval.create({
        data: {
          companyId,
          quotationId,
          decision: dto.decision,
          customerName: dto.customerName.trim(),
          customerEmail: dto.customerEmail?.trim() || null,
          comments: dto.comments?.trim() || null,
          signatureData: dto.signatureData || null,
          ipAddress: dto.ipAddress || null,
        },
      });

      await tx.quotation.update({
        where: { id: quotationId },
        data: {
          status: newStatus,
          ...(dto.decision === 'ACCEPTED' ? { approvedAt: new Date(), rejectedAt: null } : {}),
          ...(dto.decision === 'REJECTED' ? { rejectedAt: new Date(), approvedAt: null } : {}),
          ...(dto.followUpDate
            ? { followUpDate: new Date(`${dto.followUpDate.slice(0, 10)}T00:00:00.000Z`) }
            : {}),
          ...(dto.followUpNotes !== undefined || (dto.decision === 'UNDER_NEGOTIATION' && dto.comments)
            ? { followUpNotes: (dto.followUpNotes ?? dto.comments)?.trim() || null }
            : {}),
        },
      });

      await tx.quotationActivityLog.create({
        data: {
          companyId,
          quotationId,
          actorUserId: dto.actorUserId || null,
          actorName: dto.customerName.trim(),
          action: `CUSTOMER_${dto.decision}`,
          details: dto.comments?.trim() || `Customer marked quotation ${dto.decision}`,
        },
      });
    });

    await this.audit.log({
      companyId,
      actorUserId: dto.actorUserId || null,
      entityType: 'Quotation',
      entityId: quotationId,
      action: `CUSTOMER_${dto.decision}`,
      afterData: { customerName: dto.customerName, decision: dto.decision },
    });

    return this.prisma.quotation.findUnique({
      where: { id: quotationId },
      include: { approvals: { orderBy: { decidedAt: 'desc' } } },
    });
  }

  async getPublicQuotationByToken(token: string) {
    const q = await this.prisma.quotation.findUnique({
      where: { approvalToken: token },
      include: {
        company: {
          select: {
            id: true,
            name: true,
            legalName: true,
            gstin: true,
            phone: true,
            email: true,
            address: true,
            city: true,
            logoUrl: true,
            bankName: true,
            bankAccountNo: true,
            bankIfsc: true,
            upiId: true,
          },
        },
        customer: true,
        sections: { orderBy: { sortOrder: 'asc' } },
        items: { orderBy: { sortOrder: 'asc' } },
        attachments: { where: { includeInPdf: true }, orderBy: { createdAt: 'desc' } },
        approvals: { orderBy: { decidedAt: 'desc' } },
      },
    });
    if (!q) throw new NotFoundException('Invalid or expired quotation approval link');

    // Track viewed status once if currently SENT
    if (q.status === QuotationLifecycleStatus.SENT && !q.viewedAt) {
      await this.prisma.$transaction([
        this.prisma.quotation.update({
          where: { id: q.id },
          data: { status: QuotationLifecycleStatus.VIEWED, viewedAt: new Date() },
        }),
        this.prisma.quotationActivityLog.create({
          data: {
            companyId: q.companyId,
            quotationId: q.id,
            action: 'CUSTOMER_VIEWED',
            details: 'Customer opened public approval link',
          },
        }),
      ]);
      q.status = QuotationLifecycleStatus.VIEWED;
      q.viewedAt = new Date();
    }

    return this.sanitizeQuotationForViewer(q, false);
  }

  async decidePublicByToken(
    token: string,
    dto: {
      decision: 'ACCEPTED' | 'REJECTED' | 'UNDER_NEGOTIATION';
      customerName: string;
      customerEmail?: string;
      comments?: string;
      signatureData?: string;
      ipAddress?: string;
    },
  ) {
    const q = await this.prisma.quotation.findUnique({
      where: { approvalToken: token },
      select: { id: true, companyId: true },
    });
    if (!q) throw new NotFoundException('Invalid quotation approval link');

    await this.recordDecision(q.companyId, q.id, dto);
    return this.getPublicQuotationByToken(token);
  }

  async convertToProjectOrJob(companyId: string, user: AuthUser, id: string) {
    const q = await this.prisma.quotation.findFirst({
      where: { id, companyId },
      include: {
        customer: true,
        sections: { orderBy: { sortOrder: 'asc' } },
        items: { orderBy: { sortOrder: 'asc' } },
        attachments: true,
      },
    });
    if (!q) throw new NotFoundException('Quotation not found');
    if (q.status !== QuotationLifecycleStatus.ACCEPTED) {
      throw new BadRequestException(
        'Only customer ACCEPTED quotations can be converted into a Project or Service Job',
      );
    }
    if (q.convertedAt || q.convertedProjectId || q.convertedBookingId) {
      throw new ConflictException(
        'This quotation has already been converted. Duplicate conversion is blocked.',
      );
    }

    const divDetails = (q.divisionDetails || {}) as Record<string, any>;

    if (q.division === BusinessDivision.HANDYMAN) {
      const bookingCount = await this.prisma.serviceBooking.count({ where: { companyId } });
      const bookingNumber = `SRV-${String(bookingCount + 1).padStart(5, '0')}`;
      const jobCode = `JOB-${String(bookingCount + 1).padStart(5, '0')}`;

      const booking = await this.prisma.$transaction(async (tx) => {
        const createdBooking = await tx.serviceBooking.create({
          data: {
            companyId,
            bookingNumber,
            jobCode,
            customerId: q.customerId,
            title: q.projectName || q.subject || 'Handyman Service Job',
            serviceCategory: divDetails.serviceCategory || 'GENERAL_HANDYMAN',
            priority: divDetails.priority || 'NORMAL',
            serviceAddress:
              q.projectLocation || q.customer.siteAddress || q.customer.address || 'Customer Site',
            scheduledAt: divDetails.expectedWorkDate
              ? new Date(`${String(divDetails.expectedWorkDate).slice(0, 10)}T10:00:00.000Z`)
              : new Date(),
            status: ServiceBookingStatus.BOOKED,
            customerComplaint: divDetails.problemDescription || q.description || q.subject || null,
            inspectionFindings: divDetails.inspectionFindings || null,
            workPerformed: q.items.map((it) => `${it.srNo}. ${it.description}`).join('; '),
            visitingCharge: Number(divDetails.visitingCharge ?? 0),
            labourCharge: Number(q.totalLabourCost),
            materialCharge: Number(q.totalMaterialCost),
            transportCharge: Number(q.transportationCost),
            additionalCharge: roundMoney(Number(q.totalEquipmentCost) + Number(q.otherCharges)),
            discountAmount: roundMoney(Number(q.itemDiscountTotal) + Number(q.overallDiscountAmount)),
            advanceReceived: Number(q.advanceAmount),
            notes: `Converted from Accepted Quotation ${q.quotationNumber} (Grand Total Rs.${q.grandTotal})`,
            createdById: user.userId,
          },
        });

        await tx.quotation.update({
          where: { id: q.id },
          data: { convertedBookingId: createdBooking.id, convertedAt: new Date() },
        });

        await tx.quotationActivityLog.create({
          data: {
            companyId,
            quotationId: q.id,
            actorUserId: user.userId,
            action: 'CONVERTED_TO_SERVICE_JOB',
            details: `Converted accepted quotation ${q.quotationNumber} into Service Job ${bookingNumber} (${jobCode})`,
            metadata: { bookingId: createdBooking.id, bookingNumber, jobCode },
          },
        });

        return createdBooking;
      });

      await this.audit.log({
        companyId,
        actorUserId: user.userId,
        entityType: 'Quotation',
        entityId: q.id,
        action: 'CONVERTED_TO_SERVICE_JOB',
        afterData: { bookingId: booking.id, bookingNumber: booking.bookingNumber },
      });

      return {
        convertedType: 'SERVICE_JOB',
        booking,
        quotation: await this.getQuotationById(companyId, user, q.id),
      };
    }

    // NEW_CONSTRUCTION or RENOVATION -> create Project + initial Site + RenovationScopeItems / BOQ breakdown
    const projCategory =
      q.division === BusinessDivision.RENOVATION
        ? ProjectCategory.RENOVATION
        : ProjectCategory.CONSTRUCTION;
    const projCount = await this.prisma.project.count({ where: { companyId } });
    const projCode = `${projCategory === ProjectCategory.RENOVATION ? 'REN' : 'PRJ'}-${String(
      projCount + 1,
    ).padStart(4, '0')}`;

    const result = await this.prisma.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: {
          companyId,
          code: projCode,
          name: q.projectName,
          projectCategory: projCategory,
          industryType:
            divDetails.buildingType === 'COMMERCIAL' ? 'COMMERCIAL' : 'RESIDENTIAL',
          status: ProjectStatus.ACTIVE,
          customerId: q.customerId,
          clientName: q.customer.name,
          contractValue: Number(q.grandTotal),
          budgetAmount:
            Number(q.estimatedTotalCost) > 0
              ? Number(q.estimatedTotalCost)
              : Number(q.taxableAmount),
          startDate: divDetails.proposedStartDate
            ? new Date(`${String(divDetails.proposedStartDate).slice(0, 10)}T00:00:00.000Z`)
            : new Date(),
          expectedEndDate: divDetails.expectedCompletionDate
            ? new Date(`${String(divDetails.expectedCompletionDate).slice(0, 10)}T00:00:00.000Z`)
            : null,
          description: `Converted from Accepted Quotation ${q.quotationNumber}. ${
            q.description || q.subject || ''
          }`.trim(),
        },
      });

      const site = await tx.site.create({
        data: {
          companyId,
          projectId: project.id,
          code: 'SITE-01',
          name: `${q.projectName} — Main Site`,
          address:
            q.projectLocation ||
            divDetails.plotAddress ||
            divDetails.propertyAddress ||
            q.customer.siteAddress ||
            q.customer.address ||
            'Project Site',
        },
      });

      // Transfer approved quotation items as BOQ / Renovation Scope items linked to the project & site
      const secMap = new Map(q.sections.map((s) => [s.id, s]));
      for (const it of q.items) {
        const sec = it.sectionId ? secMap.get(it.sectionId) : null;
        await tx.renovationScopeItem.create({
          data: {
            companyId,
            projectId: project.id,
            siteId: site.id,
            areaZone: sec?.roomName || sec?.title || 'Main Scope',
            workCategory: it.workCategory,
            description: `${it.description}${it.specifications ? ` (${it.specifications})` : ''}`,
            uom: it.customUnit || it.unit,
            estimatedQty: Number(it.quantity),
            estimatedRate: Number(it.unitRate),
            estimatedAmount: Number(it.lineTotal),
            status: RenovationScopeStatus.PLANNED,
          },
        });
      }

      await tx.quotation.update({
        where: { id: q.id },
        data: { convertedProjectId: project.id, convertedAt: new Date() },
      });

      if (q.materialSpecScheduleId) {
        await tx.clientMaterialSchedule.updateMany({
          where: { id: q.materialSpecScheduleId, companyId },
          data: { projectId: project.id, siteId: site.id },
        });
      }

      await tx.quotationActivityLog.create({
        data: {
          companyId,
          quotationId: q.id,
          actorUserId: user.userId,
          action:
            projCategory === ProjectCategory.RENOVATION
              ? 'CONVERTED_TO_RENOVATION_PROJECT'
              : 'CONVERTED_TO_CONSTRUCTION_PROJECT',
          details: `Converted accepted quotation ${q.quotationNumber} into ${projCategory} Project ${projCode}`,
          metadata: { projectId: project.id, projectCode: projCode, siteId: site.id },
        },
      });

      return { project, site };
    });

    await this.audit.log({
      companyId,
      actorUserId: user.userId,
      entityType: 'Quotation',
      entityId: q.id,
      action: 'CONVERTED_TO_PROJECT',
      afterData: { projectId: result.project.id, projectCode: result.project.code },
    });

    return {
      convertedType:
        projCategory === ProjectCategory.RENOVATION
          ? 'RENOVATION_PROJECT'
          : 'CONSTRUCTION_PROJECT',
      project: result.project,
      site: result.site,
      quotation: await this.getQuotationById(companyId, user, q.id),
    };
  }

  async addAttachment(
    companyId: string,
    user: AuthUser,
    quotationId: string,
    dto: {
      category: string;
      title: string;
      fileName: string;
      mimeType: string;
      fileDataUrl: string;
      includeInPdf?: boolean;
    },
  ) {
    const q = await this.prisma.quotation.findFirst({ where: { id: quotationId, companyId } });
    if (!q) throw new NotFoundException('Quotation not found');

    const att = await this.prisma.quotationAttachment.create({
      data: {
        companyId,
        quotationId,
        category: dto.category || 'OTHER',
        title: dto.title.trim(),
        fileName: dto.fileName.trim(),
        mimeType: dto.mimeType || 'application/octet-stream',
        fileDataUrl: dto.fileDataUrl,
        includeInPdf: dto.includeInPdf !== false,
        uploadedById: user.userId,
      },
    });
    return att;
  }

  async toggleAttachmentPdf(
    companyId: string,
    quotationId: string,
    attachmentId: string,
    includeInPdf: boolean,
  ) {
    const att = await this.prisma.quotationAttachment.findFirst({
      where: { id: attachmentId, quotationId, companyId },
    });
    if (!att) throw new NotFoundException('Attachment not found');
    return this.prisma.quotationAttachment.update({
      where: { id: attachmentId },
      data: { includeInPdf },
    });
  }

  async deleteAttachment(companyId: string, quotationId: string, attachmentId: string) {
    const att = await this.prisma.quotationAttachment.findFirst({
      where: { id: attachmentId, quotationId, companyId },
    });
    if (!att) throw new NotFoundException('Attachment not found');
    await this.prisma.quotationAttachment.delete({ where: { id: attachmentId } });
    return { deleted: true };
  }

  async logShareActivity(
    companyId: string,
    user: AuthUser,
    quotationId: string,
    channel: 'EMAIL' | 'WHATSAPP' | 'APPROVAL_LINK' | 'PDF_DOWNLOAD' | 'PRINT',
    details?: string,
  ) {
    const q = await this.prisma.quotation.findFirst({ where: { id: quotationId, companyId } });
    if (!q) throw new NotFoundException('Quotation not found');
    return this.prisma.quotationActivityLog.create({
      data: {
        companyId,
        quotationId,
        actorUserId: user.userId,
        action: `SHARED_${channel}`,
        details: details || `Document ${channel.toLowerCase()} action`,
      },
    });
  }

  // Templates & Terms Management
  async listTemplates(companyId: string, division?: BusinessDivision) {
    return this.prisma.quotationTemplate.findMany({
      where: { companyId, ...(division ? { division } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createTemplate(
    companyId: string,
    userId: string,
    dto: {
      name: string;
      division: BusinessDivision;
      templateType?: string;
      category?: string;
      payload: any;
    },
  ) {
    return this.prisma.quotationTemplate.create({
      data: {
        companyId,
        name: dto.name.trim(),
        division: dto.division,
        templateType: dto.templateType || 'FULL_QUOTATION',
        category: dto.category?.trim() || null,
        payload: dto.payload ?? {},
        createdById: userId,
      },
    });
  }

  async deleteTemplate(companyId: string, id: string) {
    const existing = await this.prisma.quotationTemplate.findFirst({ where: { id, companyId } });
    if (!existing) throw new NotFoundException('Template not found');
    await this.prisma.quotationTemplate.delete({ where: { id } });
    return { deleted: true };
  }

  async listCompanyTerms(companyId: string) {
    return this.prisma.quotationTerm.findMany({
      where: { companyId, quotationId: null },
      orderBy: [{ templateName: 'asc' }, { sortOrder: 'asc' }],
    });
  }

  async createCompanyTerm(
    companyId: string,
    dto: { templateName?: string; sectionKey: string; title: string; content: string; sortOrder?: number },
  ) {
    return this.prisma.quotationTerm.create({
      data: {
        companyId,
        quotationId: null,
        templateName: dto.templateName?.trim() || 'Standard Company Terms',
        sectionKey: dto.sectionKey,
        title: dto.title.trim(),
        content: dto.content.trim(),
        isCustom: false,
        sortOrder: dto.sortOrder ?? 1,
      },
    });
  }

  async deleteCompanyTerm(companyId: string, id: string) {
    const existing = await this.prisma.quotationTerm.findFirst({
      where: { id, companyId, quotationId: null },
    });
    if (!existing) throw new NotFoundException('Term clause not found');
    await this.prisma.quotationTerm.delete({ where: { id } });
    return { deleted: true };
  }
}
