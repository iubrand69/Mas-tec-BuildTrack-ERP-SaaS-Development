import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AccountType, Prisma } from '@prisma/client';
import { roundMoney } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';

export const SYSTEM_ACCOUNTS: Array<{
  code: string;
  name: string;
  type: AccountType;
}> = [
  { code: '1001', name: 'Cash on Hand', type: AccountType.ASSET },
  { code: '1002', name: 'Bank Account (Operating)', type: AccountType.ASSET },
  { code: '1100', name: 'Material Inventory Asset', type: AccountType.ASSET },
  { code: '1150', name: 'Labour Advances Receivable', type: AccountType.ASSET },
  { code: '1201', name: 'Input CGST Credit', type: AccountType.ASSET },
  { code: '1202', name: 'Input SGST Credit', type: AccountType.ASSET },
  { code: '1203', name: 'Input IGST Credit', type: AccountType.ASSET },
  { code: '1300', name: 'Customer Accounts Receivable', type: AccountType.ASSET },
  { code: '2001', name: 'Supplier Accounts Payable', type: AccountType.LIABILITY },
  { code: '2002', name: 'Labour Wages Payable', type: AccountType.LIABILITY },
  { code: '2003', name: 'Technician Earnings Payable', type: AccountType.LIABILITY },
  { code: '2100', name: 'Customer Advances & Deposits', type: AccountType.LIABILITY },
  { code: '2110', name: 'Customer Retention Held', type: AccountType.LIABILITY },
  { code: '2201', name: 'Output CGST Payable', type: AccountType.LIABILITY },
  { code: '2202', name: 'Output SGST Payable', type: AccountType.LIABILITY },
  { code: '2203', name: 'Output IGST Payable', type: AccountType.LIABILITY },
  { code: '4001', name: 'Service & Handyman Revenue', type: AccountType.INCOME },
  { code: '4002', name: 'AMC & Maintenance Revenue', type: AccountType.INCOME },
  { code: '4003', name: 'Renovation & Contracting Revenue', type: AccountType.INCOME },
  { code: '5001', name: 'Direct Labour Expense', type: AccountType.EXPENSE },
  { code: '5002', name: 'Material Consumption Expense', type: AccountType.EXPENSE },
  { code: '5003', name: 'Material Wastage Loss', type: AccountType.EXPENSE },
  { code: '5004', name: 'Technician Service Payout Expense', type: AccountType.EXPENSE },
  { code: '5005', name: 'Subcontractor & Contractor Expense', type: AccountType.EXPENSE },
  { code: '5006', name: 'Site Expenses (Transport, Equipment & Misc)', type: AccountType.EXPENSE },
];

export interface JournalLineInput {
  accountCode: string;
  debit: number;
  credit: number;
  description?: string;
  projectId?: string | null;
  siteId?: string | null;
}

export interface PostJournalInput {
  companyId: string;
  entryDate: Date;
  projectId?: string | null;
  siteId?: string | null;
  sourceType: string;
  sourceId: string;
  narration: string;
  createdById: string;
  lines: JournalLineInput[];
}

@Injectable()
export class AccountingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async seedDefaultAccounts(
    companyId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const client = tx ?? this.prisma;
    for (const acc of SYSTEM_ACCOUNTS) {
      await client.account.upsert({
        where: { companyId_code: { companyId, code: acc.code } },
        update: {},
        create: {
          companyId,
          code: acc.code,
          name: acc.name,
          type: acc.type,
          isSystem: true,
        },
      });
    }
  }

  async postBalancedJournal(
    input: PostJournalInput,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma;
    if (!input.lines.length) {
      throw new BadRequestException('Journal entry must contain at least two lines');
    }

    let totalDebit = 0;
    let totalCredit = 0;
    for (const line of input.lines) {
      const d = roundMoney(line.debit);
      const c = roundMoney(line.credit);
      if (d < 0 || c < 0) {
        throw new BadRequestException('Journal debit and credit cannot be negative');
      }
      if (d === 0 && c === 0) {
        continue;
      }
      if (d > 0 && c > 0) {
        throw new BadRequestException('A single journal line cannot have both debit and credit');
      }
      totalDebit = roundMoney(totalDebit + d);
      totalCredit = roundMoney(totalCredit + c);
    }

    if (totalDebit <= 0 || totalDebit !== totalCredit) {
      throw new BadRequestException(
        `Unbalanced journal entry rejected: debit=${totalDebit}, credit=${totalCredit}`,
      );
    }

    const nonZeroLines = input.lines.filter(
      (l) => roundMoney(l.debit) > 0 || roundMoney(l.credit) > 0,
    );
    const codes = Array.from(new Set(nonZeroLines.map((l) => l.accountCode)));
    let accounts = await client.account.findMany({
      where: { companyId: input.companyId, code: { in: codes } },
    });
    let byCode = new Map(accounts.map((a) => [a.code, a]));

    const missingSystemCodes = codes.filter(
      (code) => !byCode.has(code) && SYSTEM_ACCOUNTS.some((sa) => sa.code === code),
    );
    if (missingSystemCodes.length > 0) {
      await this.seedDefaultAccounts(input.companyId, client);
      accounts = await client.account.findMany({
        where: { companyId: input.companyId, code: { in: codes } },
      });
      byCode = new Map(accounts.map((a) => [a.code, a]));
    }

    for (const code of codes) {
      if (!byCode.has(code)) {
        throw new NotFoundException(`Chart of accounts missing system code ${code}`);
      }
    }

    const count = await client.journalEntry.count({
      where: { companyId: input.companyId },
    });
    const entryNumber = `JV-${String(count + 1).padStart(6, '0')}`;

    const entry = await client.journalEntry.create({
      data: {
        companyId: input.companyId,
        entryNumber,
        entryDate: input.entryDate,
        projectId: input.projectId ?? null,
        siteId: input.siteId ?? null,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        narration: input.narration,
        status: 'POSTED',
        totalDebit,
        totalCredit,
        createdById: input.createdById,
        lines: {
          create: nonZeroLines.map((l) => ({
            accountId: byCode.get(l.accountCode)!.id,
            debit: roundMoney(l.debit),
            credit: roundMoney(l.credit),
            description: l.description ?? input.narration,
            projectId: l.projectId ?? input.projectId ?? null,
            siteId: l.siteId ?? input.siteId ?? null,
          })),
        },
      },
      include: {
        lines: { include: { account: true } },
      },
    });

    await this.audit.log(
      {
        companyId: input.companyId,
        actorUserId: input.createdById,
        entityType: 'JournalEntry',
        entityId: entry.id,
        action: 'POSTED',
        afterData: {
          entryNumber: entry.entryNumber,
          sourceType: entry.sourceType,
          sourceId: entry.sourceId,
          totalDebit,
          totalCredit,
        },
      },
      client,
    );

    return entry;
  }

  async reverseJournal(
    companyId: string,
    journalEntryId: string,
    actorUserId: string,
    reason: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const original = await tx.journalEntry.findFirst({
        where: { id: journalEntryId, companyId },
        include: { lines: { include: { account: true } } },
      });
      if (!original) {
        throw new NotFoundException('Journal entry not found');
      }
      if (original.status === 'REVERSED') {
        throw new BadRequestException('Journal entry is already reversed');
      }

      const reversal = await this.postBalancedJournal(
        {
          companyId,
          entryDate: new Date(),
          projectId: original.projectId,
          siteId: original.siteId,
          sourceType: 'JOURNAL_REVERSAL',
          sourceId: original.id,
          narration: `Reversal of ${original.entryNumber}: ${reason}`,
          createdById: actorUserId,
          lines: original.lines.map((l) => ({
            accountCode: l.account.code,
            debit: Number(l.credit),
            credit: Number(l.debit),
            description: `Reversal: ${l.description ?? ''}`,
            projectId: l.projectId,
            siteId: l.siteId,
          })),
        },
        tx,
      );

      await tx.journalEntry.update({
        where: { id: original.id },
        data: { status: 'REVERSED', reversedByEntryId: reversal.id },
      });

      // Keep linked supplier purchase invoices synced when a SUPPLIER_PAYMENT journal is reversed in Accounting
      if (original.sourceType === 'SUPPLIER_PAYMENT') {
        const linkedPayments = await tx.supplierPayment.findMany({
          where: { companyId, journalEntryId: original.id },
        });
        for (const sp of linkedPayments) {
          if (sp.purchaseInvoiceId) {
            const inv = await tx.materialPurchaseInvoice.findFirst({
              where: { id: sp.purchaseInvoiceId, companyId },
            });
            if (inv) {
              const nextPaid = Math.max(
                0,
                roundMoney(Number(inv.paidAmount) - Number(sp.amount)),
              );
              await tx.materialPurchaseInvoice.update({
                where: { id: inv.id },
                data: {
                  paidAmount: nextPaid,
                  paymentStatus:
                    nextPaid <= 0.005
                      ? 'UNPAID'
                      : nextPaid >= Number(inv.totalAmount) - 0.005
                        ? 'PAID'
                        : 'PARTIAL',
                },
              });
            }
          }
        }
      }

      return reversal;
    });
  }

  async listAccounts(companyId: string) {
    return this.prisma.account.findMany({
      where: { companyId },
      orderBy: { code: 'asc' },
    });
  }

  async listJournals(companyId: string, projectId?: string) {
    return this.prisma.journalEntry.findMany({
      where: {
        companyId,
        ...(projectId ? { projectId } : {}),
      },
      include: {
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
        lines: {
          include: { account: { select: { id: true, code: true, name: true, type: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async getTrialBalance(companyId: string) {
    const accounts = await this.prisma.account.findMany({
      where: { companyId },
      orderBy: { code: 'asc' },
    });
    const grouped = await this.prisma.journalLine.groupBy({
      by: ['accountId'],
      where: { journalEntry: { companyId } },
      _sum: { debit: true, credit: true },
    });
    const sums = new Map(grouped.map((g) => [g.accountId, g._sum]));
    return accounts.map((acc) => {
      const s = sums.get(acc.id);
      const debit = roundMoney(Number(s?.debit ?? 0));
      const credit = roundMoney(Number(s?.credit ?? 0));
      return {
        accountId: acc.id,
        code: acc.code,
        name: acc.name,
        type: acc.type,
        debit,
        credit,
        netBalance: roundMoney(debit - credit),
      };
    });
  }
}
