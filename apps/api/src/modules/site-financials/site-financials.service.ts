import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PaymentMode,
  ProjectCategory,
  ProjectPaymentKind,
  ProjectPaymentType,
  SiteExpenseCategory,
} from '@prisma/client';
import { roundMoney } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { AccountingService } from '../accounting/accounting.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';

export interface RecordReceiptDto {
  paymentDate: string;
  projectId?: string;
  siteId?: string;
  serviceBookingId?: string;
  amcContractId?: string;
  customerId: string;
  paymentKind?: ProjectPaymentKind;
  paymentType?: ProjectPaymentType;
  paymentMode?: PaymentMode;
  amount: number;
  retentionAmount?: number;
  transactionReference?: string;
  bankUpiDetails?: string;
  notes?: string;
  applyToReceivable?: boolean;
  idempotencyKey?: string;
}

export interface RecordSiteExpenseDto {
  expenseDate: string;
  projectId: string;
  siteId?: string;
  category: SiteExpenseCategory;
  vendorOrContractorName: string;
  description: string;
  amount: number;
  paymentMode?: PaymentMode;
  referenceNo?: string;
  idempotencyKey?: string;
}

@Injectable()
export class SiteFinancialsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly accounting: AccountingService,
  ) {}

  private async nextReceiptNumber(companyId: string): Promise<string> {
    const yr = new Date().getFullYear();
    const prefix = `RCP-${yr}-`;
    const count = await this.prisma.projectPaymentReceipt.count({
      where: { companyId, receiptNumber: { startsWith: prefix } },
    });
    for (let i = count + 1; i < count + 500; i++) {
      const candidate = `${prefix}${String(i).padStart(4, '0')}`;
      const exists = await this.prisma.projectPaymentReceipt.findUnique({
        where: { companyId_receiptNumber: { companyId, receiptNumber: candidate } },
      });
      if (!exists) return candidate;
    }
    return `${prefix}${Date.now().toString().slice(-5)}`;
  }

  private async nextExpenseNumber(companyId: string): Promise<string> {
    const yr = new Date().getFullYear();
    const prefix = `EXP-${yr}-`;
    const count = await this.prisma.siteExpense.count({
      where: { companyId, expenseNumber: { startsWith: prefix } },
    });
    for (let i = count + 1; i < count + 500; i++) {
      const candidate = `${prefix}${String(i).padStart(4, '0')}`;
      const exists = await this.prisma.siteExpense.findUnique({
        where: { companyId_expenseNumber: { companyId, expenseNumber: candidate } },
      });
      if (!exists) return candidate;
    }
    return `${prefix}${Date.now().toString().slice(-5)}`;
  }

  async getProjectFinancialSummary(
    companyId: string,
    projectId: string,
    siteId?: string,
    filters?: {
      search?: string;
      fromDate?: string;
      toDate?: string;
      paymentType?: ProjectPaymentType;
    },
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, companyId },
      include: {
        customer: true,
        sites: {
          include: {
            siteManager: { select: { id: true, fullName: true, email: true } },
            warehouse: { select: { id: true, code: true, name: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
        sourceQuotations: {
          include: { versions: { orderBy: { versionNumber: 'asc' } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!project) throw new NotFoundException('Project not found in company');

    if (siteId) {
      const ownsSite = project.sites.some((s) => s.id === siteId);
      if (!ownsSite) {
        throw new BadRequestException('Selected site does not belong to this project');
      }
    }

    // 1. Quotation Summary
    const linkedQuotes = project.sourceQuotations || [];
    const latestQuote = linkedQuotes[0] || null;
    let originalQuotationAmount = Number(project.contractValue || 0);
    let approvedRevisedQuotationAmount = 0;
    let approvedVariations = 0;
    let estimatedTotalCost = Number(project.budgetAmount || 0);

    if (latestQuote) {
      const v1 = latestQuote.versions?.[0];
      originalQuotationAmount = v1 ? Number(v1.previousAmount) : Number(latestQuote.grandTotal);
      if (latestQuote.versionNumber > 1) {
        approvedRevisedQuotationAmount = Number(latestQuote.grandTotal);
        approvedVariations = roundMoney(approvedRevisedQuotationAmount - originalQuotationAmount);
      }
      if (Number(latestQuote.estimatedTotalCost) > 0) {
        estimatedTotalCost = Number(latestQuote.estimatedTotalCost);
      }
    }

    const totalProjectContractValue =
      approvedRevisedQuotationAmount > 0
        ? approvedRevisedQuotationAmount
        : originalQuotationAmount > 0
          ? originalQuotationAmount
          : Number(project.contractValue || 0);

    const budgetAmount =
      Number(project.budgetAmount) > 0 ? Number(project.budgetAmount) : estimatedTotalCost;

    // 2. Payments & Invoices (strictly project + optional site isolation)
    const siteIdsFilter = siteId ? [siteId] : project.sites.map((s) => s.id);
    const [
      receipts,
      invoices,
      grns,
      purchaseInvoices,
      supplierPayments,
      siteBalances,
      siteMaterialConfigs,
      labourPayments,
      siteExpenses,
      ledgerLines,
    ] = await Promise.all([
      this.prisma.projectPaymentReceipt.findMany({
        where: {
          companyId,
          projectId,
          ...(siteId ? { siteId } : {}),
        },
        include: {
          customer: { select: { id: true, name: true, code: true, phone: true } },
          site: { select: { id: true, code: true, name: true } },
        },
        orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.serviceInvoice.findMany({
        where: {
          companyId,
          projectId,
          status: { not: 'CANCELLED' },
        },
        include: {
          payments: { orderBy: { paymentDate: 'desc' } },
        },
      }),
      this.prisma.goodsReceiptNote.findMany({
        where: {
          companyId,
          projectId,
          approvalStatus: 'APPROVED',
          ...(siteId ? { siteId } : {}),
        },
        select: { id: true, poId: true, totalAmount: true },
      }),
      this.prisma.materialPurchaseInvoice.findMany({
        where: {
          companyId,
          projectId,
          ...(siteId ? { siteId } : {}),
        },
        select: { id: true, poId: true, totalAmount: true, paidAmount: true },
      }),
      this.prisma.supplierPayment.findMany({
        where: {
          companyId,
          projectId,
          ...(siteId ? { siteId } : {}),
        },
        select: { id: true, amount: true },
      }),
      this.prisma.inventoryBalance.findMany({
        where: {
          companyId,
          warehouse: { siteId: { in: siteIdsFilter } },
        },
        select: { quantityOnHand: true, averageCost: true },
      }),
      this.prisma.siteMaterialConfig.findMany({
        where: {
          companyId,
          siteId: { in: siteIdsFilter },
        },
        select: { budgetAmount: true },
      }),
      this.prisma.labourPayment.findMany({
        where: {
          companyId,
          projectId,
          ...(siteId ? { siteId } : {}),
        },
        select: { id: true, amount: true },
      }),
      this.prisma.siteExpense.findMany({
        where: {
          companyId,
          projectId,
          ...(siteId ? { siteId } : {}),
        },
        include: {
          site: { select: { id: true, code: true, name: true } },
        },
        orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.journalLine.findMany({
        where: {
          projectId,
          ...(siteId ? { siteId } : {}),
          journalEntry: { companyId, status: 'POSTED' },
        },
        include: { account: { select: { code: true, type: true } } },
      }),
    ]);

    const confirmedReceipts = receipts.filter((r) => r.status === 'CONFIRMED');
    const advanceReceipts = confirmedReceipts.filter(
      (r) => r.paymentKind === ProjectPaymentKind.RECEIPT && r.paymentType === ProjectPaymentType.ADVANCE,
    );
    const progressReceipts = confirmedReceipts.filter(
      (r) =>
        r.paymentKind === ProjectPaymentKind.RECEIPT &&
        ['FOUNDATION', 'SLAB', 'BRICKWORK', 'PLASTERING', 'FINISHING', 'PROGRESS'].includes(
          r.paymentType,
        ),
    );
    const otherReceipts = confirmedReceipts.filter(
      (r) =>
        r.paymentKind === ProjectPaymentKind.RECEIPT &&
        ['FINAL', 'OTHER'].includes(r.paymentType),
    );
    const refundRows = confirmedReceipts.filter(
      (r) => r.paymentKind === ProjectPaymentKind.REFUND,
    );
    const creditNoteRows = confirmedReceipts.filter(
      (r) => r.paymentKind === ProjectPaymentKind.CREDIT_NOTE,
    );
    const retentionRows = confirmedReceipts.filter(
      (r) => r.paymentKind === ProjectPaymentKind.RETENTION || Number(r.retentionAmount) > 0,
    );

    const invoicePaymentsSum = siteId
      ? 0
      : roundMoney(invoices.reduce((s, inv) => s + Number(inv.paidAmount), 0));
    const totalAmountInvoiced = siteId
      ? 0
      : roundMoney(invoices.reduce((s, inv) => s + Number(inv.totalAmount), 0));

    const totalAdvanceReceived = roundMoney(
      advanceReceipts.reduce((s, r) => s + Number(r.amount), 0),
    );
    const totalProgressPaymentsReceived = roundMoney(
      progressReceipts.reduce((s, r) => s + Number(r.amount), 0),
    );
    const totalOtherPaymentsReceived = roundMoney(
      otherReceipts.reduce((s, r) => s + Number(r.amount), 0) + invoicePaymentsSum,
    );
    const totalRefunds = roundMoney(refundRows.reduce((s, r) => s + Number(r.amount), 0));
    const totalCreditNotes = roundMoney(creditNoteRows.reduce((s, r) => s + Number(r.amount), 0));
    const totalRefundsAndCredits = roundMoney(totalRefunds + totalCreditNotes);
    const totalRetentionHeld = roundMoney(
      retentionRows.reduce(
        (s, r) =>
          s +
          (r.paymentKind === ProjectPaymentKind.RETENTION ? Number(r.amount) : Number(r.retentionAmount)),
        0,
      ),
    );

    // Advance MUST be included in Total Received once (never added twice!); Credit Notes reduce Outstanding, not cash Received!
    const totalAmountReceived = roundMoney(
      totalAdvanceReceived +
        totalProgressPaymentsReceived +
        totalOtherPaymentsReceived -
        totalRefunds,
    );
    const totalOutstandingAmount = roundMoney(
      Math.max(0, totalProjectContractValue - totalAmountReceived - totalCreditNotes),
    );

    // 3. Expenses & Costs (Single accounting source of truth: inventory purchases stay Asset 1100 until Consumed/Wasted)
    const linkedPoIds = new Set(purchaseInvoices.map((p) => p.poId).filter(Boolean) as string[]);
    const standaloneGrnCost = roundMoney(
      grns
        .filter((g) => !linkedPoIds.has(g.poId))
        .reduce((s, g) => s + Number(g.totalAmount), 0),
    );
    const invPurchaseCost = roundMoney(
      purchaseInvoices.reduce((s, p) => s + Number(p.totalAmount), 0),
    );
    const totalMaterialPurchaseCost = roundMoney(invPurchaseCost + standaloneGrnCost);

    const materialConsumptionCost = roundMoney(
      ledgerLines
        .filter((l) => l.account.code === '5002')
        .reduce((s, l) => s + (Number(l.debit) - Number(l.credit)), 0),
    );
    const materialWastageCost = roundMoney(
      ledgerLines
        .filter((l) => l.account.code === '5003')
        .reduce((s, l) => s + (Number(l.debit) - Number(l.credit)), 0),
    );
    const actualMaterialCost = roundMoney(materialConsumptionCost + materialWastageCost);
    const availableStockValue = roundMoney(
      siteBalances.reduce((s, b) => s + Number(b.quantityOnHand) * Number(b.averageCost), 0),
    );
    const supplierPaymentsTotal = roundMoney(
      supplierPayments.reduce((s, p) => s + Number(p.amount), 0),
    );
    const supplierOutstandingAmount = roundMoney(
      Math.max(0, totalMaterialPurchaseCost - supplierPaymentsTotal),
    );
    const materialBudget = roundMoney(
      siteMaterialConfigs.reduce((s, c) => s + Number(c.budgetAmount), 0) || budgetAmount,
    );
    const materialCostVariance = roundMoney(materialBudget - actualMaterialCost);

    const totalLabourPayment = roundMoney(
      labourPayments.reduce((s, p) => s + Number(p.amount), 0),
    );

    const postedExpenses = siteExpenses.filter((e) => e.status === 'POSTED');
    const totalContractorPayment = roundMoney(
      postedExpenses
        .filter((e) => e.category === SiteExpenseCategory.CONTRACTOR)
        .reduce((s, e) => s + Number(e.amount), 0),
    );
    const transportationExpenses = roundMoney(
      postedExpenses
        .filter((e) => e.category === SiteExpenseCategory.TRANSPORT)
        .reduce((s, e) => s + Number(e.amount), 0),
    );
    const equipmentExpenses = roundMoney(
      postedExpenses
        .filter((e) => e.category === SiteExpenseCategory.EQUIPMENT)
        .reduce((s, e) => s + Number(e.amount), 0),
    );
    const miscSiteExpenses = roundMoney(
      postedExpenses
        .filter(
          (e) =>
            e.category === SiteExpenseCategory.UTILITIES ||
            e.category === SiteExpenseCategory.MISC_SITE_EXPENSE,
        )
        .reduce((s, e) => s + Number(e.amount), 0),
    );
    const totalOtherSiteExpenses = roundMoney(
      transportationExpenses + equipmentExpenses + miscSiteExpenses,
    );

    // Zero double-counting: use actualMaterialCost (Consumed + Wastage from Ledger 5002+5003), not Asset purchases!
    const totalProjectExpenses = roundMoney(
      actualMaterialCost +
        totalLabourPayment +
        totalContractorPayment +
        totalOtherSiteExpenses,
    );

    const remainingProjectBudget = roundMoney(budgetAmount - totalProjectExpenses);

    // 4. Profitability using Accounting Ledger source of truth (Advances on 2100 never inflate recognizedRevenue)
    const recognizedRevenue = roundMoney(
      ledgerLines
        .filter((l) => l.account.type === 'INCOME')
        .reduce((s, l) => s + (Number(l.credit) - Number(l.debit)), 0),
    );
    const hasEstimatedCost = estimatedTotalCost > 0;
    const estimatedProfit = hasEstimatedCost
      ? roundMoney(totalProjectContractValue - estimatedTotalCost)
      : 0;
    const actualProfit = roundMoney(recognizedRevenue - totalProjectExpenses);

    // Filtered Payment History
    let paymentHistory = receipts;
    if (filters?.paymentType) {
      paymentHistory = paymentHistory.filter((r) => r.paymentType === filters.paymentType);
    }
    if (filters?.fromDate) {
      const from = new Date(`${filters.fromDate.slice(0, 10)}T00:00:00.000Z`);
      paymentHistory = paymentHistory.filter((r) => r.paymentDate >= from);
    }
    if (filters?.toDate) {
      const to = new Date(`${filters.toDate.slice(0, 10)}T23:59:59.999Z`);
      paymentHistory = paymentHistory.filter((r) => r.paymentDate <= to);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      paymentHistory = paymentHistory.filter(
        (r) =>
          r.receiptNumber.toLowerCase().includes(q) ||
          r.customer.name.toLowerCase().includes(q) ||
          (r.transactionReference || '').toLowerCase().includes(q) ||
          (r.receivedByName || '').toLowerCase().includes(q),
      );
    }

    return {
      project: {
        id: project.id,
        code: project.code,
        name: project.name,
        projectCategory: project.projectCategory,
        industryType: project.industryType,
        status: project.status,
        progressPercent: project.progressPercent,
        customerId: project.customerId,
        customerName: project.customer?.name || project.clientName || '—',
        startDate: project.startDate,
        expectedEndDate: project.expectedEndDate,
        sites: project.sites,
      },
      selectedSiteId: siteId || null,
      summary: {
        originalQuotationAmount,
        approvedVariations,
        approvedRevisedQuotationAmount,
        totalProjectContractValue,
        totalAdvanceReceived,
        totalProgressPaymentsReceived,
        totalOtherPaymentsReceived,
        totalAmountReceived,
        totalAmountInvoiced,
        totalOutstandingAmount,
        totalMaterialPurchaseCost,
        materialConsumptionCost,
        materialWastageCost,
        actualMaterialCost,
        availableStockValue,
        supplierOutstandingAmount,
        materialBudget,
        materialCostVariance,
        totalLabourPayment,
        totalContractorPayment,
        transportationExpenses,
        equipmentExpenses,
        miscSiteExpenses,
        totalOtherSiteExpenses,
        totalProjectExpenses,
        budgetAmount,
        estimatedTotalCost,
        hasEstimatedCost,
        remainingProjectBudget,
        recognizedRevenue,
        totalRefundsAndCredits,
        totalRetentionHeld,
        estimatedProfit,
        actualProfit,
      },
      paymentHistory,
      siteExpenses,
      invoicePayments: invoices.flatMap((inv) =>
        inv.payments.map((p) => ({
          id: p.id,
          receiptNumber: inv.invoiceNumber,
          paymentDate: p.paymentDate,
          paymentType: 'INVOICE_PAYMENT',
          paymentMode: p.paymentMode,
          amount: Number(p.amount),
          transactionReference: p.referenceNo,
          receivedByName: 'Invoice Collector',
          status: 'CONFIRMED',
        })),
      ),
    };
  }

  async recordPaymentReceipt(companyId: string, user: AuthUser, dto: RecordReceiptDto) {
    if (!Number.isFinite(dto.amount) || dto.amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    // Duplicate prevention via idempotency key
    if (dto.idempotencyKey) {
      const existing = await this.prisma.projectPaymentReceipt.findUnique({
        where: { companyId_idempotencyKey: { companyId, idempotencyKey: dto.idempotencyKey } },
      });
      if (existing) {
        throw new ConflictException(`Duplicate payment blocked (Receipt ${existing.receiptNumber})`);
      }
    }

    const customer = await this.prisma.customer.findFirst({
      where: { id: dto.customerId, companyId },
    });
    if (!customer) throw new NotFoundException('Customer not found in company');

    if (dto.projectId) {
      const proj = await this.prisma.project.findFirst({
        where: { id: dto.projectId, companyId },
      });
      if (!proj) throw new NotFoundException('Project not found in company');
    }

    if (dto.siteId) {
      const site = await this.prisma.site.findFirst({
        where: { id: dto.siteId, companyId },
      });
      if (!site) throw new NotFoundException('Site not found in company');
      if (dto.projectId && site.projectId !== dto.projectId) {
        throw new BadRequestException('Cannot mix payment between different project sites');
      }
    }

    const paymentKind = dto.paymentKind ?? ProjectPaymentKind.RECEIPT;
    const paymentType = dto.paymentType ?? ProjectPaymentType.PROGRESS;
    const paymentMode = dto.paymentMode ?? PaymentMode.UPI;
    const amount = roundMoney(dto.amount);
    const retentionAmount = roundMoney(dto.retentionAmount ?? 0);
    const payDate = new Date(`${dto.paymentDate.slice(0, 10)}T00:00:00.000Z`);
    const receiptNumber = await this.nextReceiptNumber(companyId);

    const cashOrBankAcc = paymentMode === PaymentMode.CASH ? '1001' : '1002';

    const receipt = await this.prisma.$transaction(async (tx) => {
      // Determine accounting journal lines per payment kind & type (Advance is Liability 2100, NOT Revenue!)
      let journalLines: Array<{ accountCode: string; debit: number; credit: number; description: string }> = [];

      if (paymentKind === ProjectPaymentKind.RECEIPT) {
        if (paymentType === ProjectPaymentType.ADVANCE) {
          journalLines = [
            {
              accountCode: cashOrBankAcc,
              debit: amount,
              credit: 0,
              description: `Customer Advance Receipt ${receiptNumber}`,
            },
            {
              accountCode: '2100',
              debit: 0,
              credit: amount,
              description: `Advance Liability (${customer.name}) - ${receiptNumber}`,
            },
          ];
        } else {
          let creditAcc = dto.applyToReceivable ? '1300' : '4003';
          if (dto.serviceBookingId && !dto.projectId) creditAcc = '4001';
          if (dto.amcContractId) creditAcc = '4002';
          if (dto.applyToReceivable === undefined && dto.projectId) {
            // Check open invoiced AR on project; credit AR if open invoices exist, else Contracting Revenue 4003
            const invAgg = await tx.serviceInvoice.aggregate({
              where: { companyId, projectId: dto.projectId, status: { not: 'CANCELLED' } },
              _sum: { totalAmount: true, paidAmount: true },
            });
            const openInv =
              Number(invAgg._sum.totalAmount ?? 0) - Number(invAgg._sum.paidAmount ?? 0);
            if (openInv >= amount) creditAcc = '1300';
          }
          journalLines = [
            {
              accountCode: cashOrBankAcc,
              debit: amount,
              credit: 0,
              description: `${paymentType} Receipt ${receiptNumber}`,
            },
            {
              accountCode: creditAcc,
              debit: 0,
              credit: amount,
              description: `${paymentType} Payment (${customer.name}) - ${receiptNumber}`,
            },
          ];
        }
      } else if (paymentKind === ProjectPaymentKind.REFUND) {
        const debitAcc = paymentType === ProjectPaymentType.ADVANCE ? '2100' : '4003';
        journalLines = [
          {
            accountCode: debitAcc,
            debit: amount,
            credit: 0,
            description: `Customer Refund ${receiptNumber}`,
          },
          {
            accountCode: cashOrBankAcc,
            debit: 0,
            credit: amount,
            description: `Refund Payout ${receiptNumber}`,
          },
        ];
      } else if (paymentKind === ProjectPaymentKind.CREDIT_NOTE) {
        journalLines = [
          {
            accountCode: '4003',
            debit: amount,
            credit: 0,
            description: `Customer Credit Note ${receiptNumber}`,
          },
          {
            accountCode: '1300',
            debit: 0,
            credit: amount,
            description: `AR Credit Note ${receiptNumber}`,
          },
        ];
      } else {
        // RETENTION
        journalLines = [
          {
            accountCode: '1300',
            debit: amount,
            credit: 0,
            description: `Retention Receivable ${receiptNumber}`,
          },
          {
            accountCode: '2110',
            debit: 0,
            credit: amount,
            description: `Customer Retention Held ${receiptNumber}`,
          },
        ];
      }

      const jv = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: payDate,
          projectId: dto.projectId ?? null,
          siteId: dto.siteId ?? null,
          sourceType: `PROJECT_${paymentKind}`,
          sourceId: receiptNumber,
          narration: `${paymentKind} ${receiptNumber} (${paymentType} via ${paymentMode}) - ${customer.name}`,
          createdById: user.userId,
          lines: journalLines,
        },
        tx,
      );

      return tx.projectPaymentReceipt.create({
        data: {
          companyId,
          receiptNumber,
          paymentDate: payDate,
          projectId: dto.projectId ?? null,
          siteId: dto.siteId ?? null,
          serviceBookingId: dto.serviceBookingId ?? null,
          amcContractId: dto.amcContractId ?? null,
          customerId: customer.id,
          paymentKind,
          paymentType,
          paymentMode,
          amount,
          retentionAmount,
          transactionReference: dto.transactionReference?.trim() || null,
          bankUpiDetails: dto.bankUpiDetails?.trim() || null,
          notes: dto.notes?.trim() || null,
          receivedById: user.userId,
          receivedByName: user.fullName || user.email,
          status: 'CONFIRMED',
          journalEntryId: jv.id,
          idempotencyKey: dto.idempotencyKey?.trim() || null,
        },
        include: {
          customer: true,
          project: { select: { id: true, code: true, name: true } },
          site: { select: { id: true, code: true, name: true } },
        },
      });
    });

    await this.audit.log({
      companyId,
      actorUserId: user.userId,
      entityType: 'ProjectPaymentReceipt',
      entityId: receipt.id,
      action: 'RECEIPT_RECORDED',
      afterData: { receiptNumber: receipt.receiptNumber, amount, paymentType, paymentMode },
    });

    return receipt;
  }

  async reversePaymentReceipt(
    companyId: string,
    user: AuthUser,
    receiptId: string,
    reason: string,
  ) {
    if (!reason?.trim()) throw new BadRequestException('Reversal reason is required');

    const receipt = await this.prisma.projectPaymentReceipt.findFirst({
      where: { id: receiptId, companyId },
    });
    if (!receipt) throw new NotFoundException('Receipt not found');
    if (receipt.status === 'REVERSED') {
      throw new BadRequestException('Receipt has already been reversed');
    }

    return this.prisma.$transaction(async (tx) => {
      if (receipt.journalEntryId) {
        const origJv = await tx.journalEntry.findFirst({
          where: { id: receipt.journalEntryId, companyId },
          include: { lines: { include: { account: true } } },
        });
        if (origJv) {
          await this.accounting.postBalancedJournal(
            {
              companyId,
              entryDate: new Date(),
              projectId: origJv.projectId,
              siteId: origJv.siteId,
              sourceType: 'RECEIPT_REVERSAL',
              sourceId: receipt.receiptNumber,
              narration: `Reversal of ${receipt.receiptNumber}: ${reason.trim()}`,
              createdById: user.userId,
              lines: origJv.lines.map((l) => ({
                accountCode: l.account.code,
                debit: Number(l.credit),
                credit: Number(l.debit),
                description: `Reverse ${receipt.receiptNumber}`,
              })),
            },
            tx,
          );
        }
      }

      const updated = await tx.projectPaymentReceipt.update({
        where: { id: receipt.id },
        data: { status: 'REVERSED', reversalReason: reason.trim() },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId: user.userId,
          entityType: 'ProjectPaymentReceipt',
          entityId: receipt.id,
          action: 'RECEIPT_REVERSED',
          beforeData: { status: receipt.status },
          afterData: { status: 'REVERSED', reason },
        },
        tx,
      );

      return updated;
    });
  }

  async recordSiteExpense(companyId: string, user: AuthUser, dto: RecordSiteExpenseDto) {
    if (!Number.isFinite(dto.amount) || dto.amount <= 0) {
      throw new BadRequestException('Expense amount must be positive');
    }
    const project = await this.prisma.project.findFirst({
      where: { id: dto.projectId, companyId },
    });
    if (!project) throw new NotFoundException('Project not found in company');

    if (dto.siteId) {
      const site = await this.prisma.site.findFirst({ where: { id: dto.siteId, companyId } });
      if (!site || site.projectId !== project.id) {
        throw new BadRequestException('Site does not belong to selected project');
      }
    }

    const expDate = new Date(`${dto.expenseDate.slice(0, 10)}T00:00:00.000Z`);
    const expenseNumber = await this.nextExpenseNumber(companyId);
    const mode = dto.paymentMode ?? PaymentMode.BANK;
    const cashBankAcc = mode === PaymentMode.CASH ? '1001' : '1002';
    const expAcc = dto.category === SiteExpenseCategory.CONTRACTOR ? '5005' : '5006';
    const amount = roundMoney(dto.amount);

    const created = await this.prisma.$transaction(async (tx) => {
      const jv = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: expDate,
          projectId: project.id,
          siteId: dto.siteId ?? null,
          sourceType: 'SITE_EXPENSE',
          sourceId: expenseNumber,
          narration: `${dto.category} Expense ${expenseNumber} - ${dto.vendorOrContractorName}`,
          createdById: user.userId,
          lines: [
            {
              accountCode: expAcc,
              debit: amount,
              credit: 0,
              description: `${dto.vendorOrContractorName}: ${dto.description}`,
            },
            {
              accountCode: cashBankAcc,
              debit: 0,
              credit: amount,
              description: `Paid via ${mode} (${expenseNumber})`,
            },
          ],
        },
        tx,
      );

      return tx.siteExpense.create({
        data: {
          companyId,
          expenseNumber,
          expenseDate: expDate,
          projectId: project.id,
          siteId: dto.siteId ?? null,
          category: dto.category,
          vendorOrContractorName: dto.vendorOrContractorName.trim(),
          description: dto.description.trim(),
          amount,
          paymentMode: mode,
          referenceNo: dto.referenceNo?.trim() || null,
          status: 'POSTED',
          journalEntryId: jv.id,
          createdById: user.userId,
          idempotencyKey: dto.idempotencyKey?.trim() || null,
        },
      });
    });

    await this.audit.log({
      companyId,
      actorUserId: user.userId,
      entityType: 'SiteExpense',
      entityId: created.id,
      action: 'SITE_EXPENSE_POSTED',
      afterData: { expenseNumber, category: dto.category, amount },
    });

    return created;
  }

  async reverseSiteExpense(
    companyId: string,
    user: AuthUser,
    expenseId: string,
    reason: string,
  ) {
    if (!reason?.trim()) throw new BadRequestException('Reversal reason is required');
    const exp = await this.prisma.siteExpense.findFirst({ where: { id: expenseId, companyId } });
    if (!exp) throw new NotFoundException('Site expense not found');
    if (exp.status === 'REVERSED') throw new BadRequestException('Expense already reversed');

    return this.prisma.$transaction(async (tx) => {
      if (exp.journalEntryId) {
        const orig = await tx.journalEntry.findFirst({
          where: { id: exp.journalEntryId, companyId },
          include: { lines: { include: { account: true } } },
        });
        if (orig) {
          await this.accounting.postBalancedJournal(
            {
              companyId,
              entryDate: new Date(),
              projectId: orig.projectId,
              siteId: orig.siteId,
              sourceType: 'SITE_EXPENSE_REVERSAL',
              sourceId: exp.expenseNumber,
              narration: `Reversal of ${exp.expenseNumber}: ${reason.trim()}`,
              createdById: user.userId,
              lines: orig.lines.map((l) => ({
                accountCode: l.account.code,
                debit: Number(l.credit),
                credit: Number(l.debit),
                description: `Reverse ${exp.expenseNumber}`,
              })),
            },
            tx,
          );
        }
      }
      return tx.siteExpense.update({
        where: { id: exp.id },
        data: { status: 'REVERSED', reversalReason: reason.trim() },
      });
    });
  }

  async getReceiptById(companyId: string, receiptId: string) {
    const r = await this.prisma.projectPaymentReceipt.findFirst({
      where: { id: receiptId, companyId },
      include: {
        company: true,
        customer: true,
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true, address: true } },
        serviceBooking: { select: { id: true, bookingNumber: true, title: true } },
        amcContract: { select: { id: true, contractNumber: true, title: true } },
      },
    });
    if (!r) throw new NotFoundException('Payment receipt not found');
    return r;
  }

  async getCompanyOverview(
    companyId: string,
    filters: {
      search?: string;
      status?: string;
      customerId?: string;
      managerId?: string;
      division?: 'ALL' | 'CONSTRUCTION' | 'RENOVATION' | 'HANDYMAN' | 'AMC';
      fromDate?: string;
      toDate?: string;
      sortBy?: 'quotation' | 'outstanding' | 'profit';
    },
  ) {
    const [projects, serviceBookings, amcContracts] = await Promise.all([
      this.prisma.project.findMany({
        where: {
          companyId,
          ...(filters.status ? { status: filters.status as any } : {}),
          ...(filters.customerId ? { customerId: filters.customerId } : {}),
          ...(filters.fromDate
            ? { createdAt: { gte: new Date(`${filters.fromDate.slice(0, 10)}T00:00:00.000Z`) } }
            : {}),
        },
        include: {
          customer: { select: { id: true, name: true } },
          sites: {
            select: {
              id: true,
              name: true,
              siteManagerId: true,
              siteManager: { select: { id: true, fullName: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.serviceBooking.findMany({
        where: {
          companyId,
          ...(filters.customerId ? { customerId: filters.customerId } : {}),
        },
        include: {
          customer: { select: { id: true, name: true } },
          materialsUsed: { select: { totalCost: true } },
          technicianEarnings: { select: { earningAmount: true } },
          invoices: { where: { status: { not: 'CANCELLED' } }, select: { totalAmount: true, paidAmount: true } },
          paymentReceipts: { where: { status: 'CONFIRMED' }, select: { amount: true, paymentKind: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.amcContract.findMany({
        where: {
          companyId,
          ...(filters.customerId ? { customerId: filters.customerId } : {}),
        },
        include: {
          customer: { select: { id: true, name: true } },
          invoices: { where: { status: { not: 'CANCELLED' } }, select: { totalAmount: true, paidAmount: true } },
          paymentReceipts: { where: { status: 'CONFIRMED' }, select: { amount: true, paymentKind: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    let filteredProjects = projects;
    if (filters.managerId) {
      filteredProjects = filteredProjects.filter((p) =>
        p.sites.some((s) => s.siteManagerId === filters.managerId),
      );
    }

    const projectSummaries = await Promise.all(
      filteredProjects.map((p) => this.getProjectFinancialSummary(companyId, p.id)),
    );

    const projectRows = projectSummaries.map((s) => ({
      rowType:
        s.project.projectCategory === ProjectCategory.RENOVATION ? 'RENOVATION' : 'CONSTRUCTION',
      id: s.project.id,
      code: s.project.code,
      title: s.project.name,
      customerName: s.project.customerName,
      managerName: s.project.sites.find((x: any) => x.siteManager)?.siteManager?.fullName || '—',
      status: s.project.status,
      quotationAmount: s.summary.totalProjectContractValue,
      advanceReceived: s.summary.totalAdvanceReceived,
      totalReceived: s.summary.totalAmountReceived,
      outstanding: s.summary.totalOutstandingAmount,
      expenses: s.summary.totalProjectExpenses,
      profit: s.summary.actualProfit,
      estimatedProfit: s.summary.estimatedProfit,
      linkPath: `/site-financials/${s.project.id}`,
    }));

    const handymanRows = serviceBookings.map((b) => {
      const matCost = b.materialsUsed.reduce((s, m) => s + Number(m.totalCost), 0);
      const techCost = b.technicianEarnings.reduce((s, e) => s + Number(e.earningAmount), 0);
      const quoted = roundMoney(
        Number(b.visitingCharge) +
          Number(b.labourCharge) +
          Number(b.materialCharge) +
          Number(b.transportCharge) +
          Number(b.additionalCharge) -
          Number(b.discountAmount),
      );
      const invTotal = roundMoney(b.invoices.reduce((s, i) => s + Number(i.totalAmount), 0));
      const invPaid = roundMoney(b.invoices.reduce((s, i) => s + Number(i.paidAmount), 0));
      const rcptPaid = roundMoney(
        b.paymentReceipts
          .filter((r) => r.paymentKind === 'RECEIPT')
          .reduce((s, r) => s + Number(r.amount), 0),
      );
      const contractAmt = invTotal > 0 ? invTotal : quoted;
      const totalReceived =
        invPaid > 0
          ? roundMoney(invPaid + rcptPaid)
          : roundMoney(rcptPaid + Number(b.advanceReceived));
      const expenses = roundMoney(matCost + techCost);
      const billedRev = invTotal || quoted;
      return {
        rowType: 'HANDYMAN',
        id: b.id,
        code: b.bookingNumber,
        title: b.title,
        customerName: b.customer.name,
        managerName: 'Service Dispatch',
        status: b.status,
        quotationAmount: contractAmt,
        advanceReceived: roundMoney(Number(b.advanceReceived)),
        totalReceived,
        outstanding: roundMoney(Math.max(0, contractAmt - totalReceived)),
        expenses,
        profit: roundMoney(billedRev - expenses),
        estimatedProfit: roundMoney(contractAmt - expenses),
        linkPath: '/services',
      };
    });

    const amcRows = amcContracts.map((a) => {
      const invPaid = a.invoices.reduce((s, i) => s + Number(i.paidAmount), 0);
      const rcptPaid = a.paymentReceipts
        .filter((r) => r.paymentKind === 'RECEIPT')
        .reduce((s, r) => s + Number(r.amount), 0);
      const totalReceived = roundMoney(invPaid + rcptPaid);
      const val = Number(a.contractValue);
      return {
        rowType: 'AMC',
        id: a.id,
        code: a.contractNumber,
        title: a.title,
        customerName: a.customer.name,
        managerName: 'AMC Operations',
        status: a.status,
        quotationAmount: val,
        advanceReceived: 0,
        totalReceived,
        outstanding: roundMoney(Math.max(0, val - totalReceived)),
        expenses: 0,
        profit: roundMoney(a.invoices.reduce((s, i) => s + Number(i.totalAmount), 0)),
        estimatedProfit: val,
        linkPath: '/maintenance',
      };
    });

    let combined = [...projectRows, ...handymanRows, ...amcRows];
    if (filters.division && filters.division !== 'ALL') {
      combined = combined.filter((r) => r.rowType === filters.division);
    }
    if (filters.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      combined = combined.filter(
        (r) =>
          r.code.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q),
      );
    }

    if (filters.sortBy === 'quotation') {
      combined.sort((a, b) => b.quotationAmount - a.quotationAmount);
    } else if (filters.sortBy === 'outstanding') {
      combined.sort((a, b) => b.outstanding - a.outstanding);
    } else if (filters.sortBy === 'profit') {
      combined.sort((a, b) => b.profit - a.profit);
    }

    const totals = {
      totalContractValue: roundMoney(combined.reduce((s, r) => s + r.quotationAmount, 0)),
      totalAdvance: roundMoney(combined.reduce((s, r) => s + r.advanceReceived, 0)),
      totalReceived: roundMoney(combined.reduce((s, r) => s + r.totalReceived, 0)),
      totalOutstanding: roundMoney(combined.reduce((s, r) => s + r.outstanding, 0)),
      totalExpenses: roundMoney(combined.reduce((s, r) => s + r.expenses, 0)),
      totalProfit: roundMoney(combined.reduce((s, r) => s + r.profit, 0)),
    };

    return { totals, rows: combined };
  }
}
