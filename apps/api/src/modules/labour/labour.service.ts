import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AttendanceStatus,
  LabourLedgerEntryType,
  PaymentMode,
  Prisma,
  WageModel,
} from '@prisma/client';
import { roundMoney } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { AccountingService } from '../accounting/accounting.service';
import { QueueService } from '../../common/queue/queue.service';

@Injectable()
export class LabourService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly accounting: AccountingService,
    private readonly queue: QueueService,
  ) {}

  private async verifyProjectSite(
    companyId: string,
    projectId: string,
    siteId: string,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma;
    const site = await client.site.findFirst({
      where: { id: siteId, companyId, projectId },
      include: { project: true },
    });
    if (!site) {
      throw new NotFoundException('Site not found for the specified project and company');
    }
    return site;
  }

  private async appendLedgerEntry(
    tx: Prisma.TransactionClient,
    params: {
      companyId: string;
      projectId: string;
      siteId: string;
      labourId: string;
      entryType: LabourLedgerEntryType;
      debitAmount: number;
      creditAmount: number;
      referenceType: string;
      referenceId: string;
      description: string;
    },
  ) {
    const last = await tx.labourLedgerEntry.findFirst({
      where: { companyId: params.companyId, labourId: params.labourId },
      orderBy: { createdAt: 'desc' },
    });
    const prevBal = Number(last?.runningBalance ?? 0);
    // Positive balance = payable to worker; debit reduces payable (advance/payment), credit increases payable (wage accrued)
    const nextBalance = roundMoney(prevBal + params.creditAmount - params.debitAmount);

    return tx.labourLedgerEntry.create({
      data: {
        companyId: params.companyId,
        projectId: params.projectId,
        siteId: params.siteId,
        labourId: params.labourId,
        entryType: params.entryType,
        debitAmount: roundMoney(params.debitAmount),
        creditAmount: roundMoney(params.creditAmount),
        runningBalance: nextBalance,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        description: params.description,
      },
    });
  }

  // --- Contractors ---
  async listContractors(companyId: string) {
    return this.prisma.labourContractor.findMany({
      where: { companyId },
      include: { _count: { select: { workers: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createContractor(
    companyId: string,
    actorUserId: string,
    dto: {
      code: string;
      name: string;
      contactPerson?: string;
      phone?: string;
      gstin?: string;
      pan?: string;
      stateCode?: string;
      tradeSpecialty?: string;
      commissionPercent?: number;
    },
  ) {
    const cleanCode = dto.code.trim().toUpperCase();
    const exists = await this.prisma.labourContractor.findUnique({
      where: { companyId_code: { companyId, code: cleanCode } },
    });
    if (exists) {
      throw new ConflictException(`Contractor code ${cleanCode} already exists`);
    }
    const contractor = await this.prisma.labourContractor.create({
      data: {
        companyId,
        code: cleanCode,
        name: dto.name.trim(),
        contactPerson: dto.contactPerson?.trim() || null,
        phone: dto.phone?.trim() || null,
        gstin: dto.gstin?.trim().toUpperCase() || null,
        pan: dto.pan?.trim().toUpperCase() || null,
        stateCode: dto.stateCode?.trim() || '27',
        tradeSpecialty: dto.tradeSpecialty?.trim() || null,
        commissionPercent: dto.commissionPercent ?? 0,
      },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'LabourContractor',
      entityId: contractor.id,
      action: 'CREATED',
      afterData: contractor,
    });
    return contractor;
  }

  // --- Workers ---
  async listWorkers(companyId: string) {
    const workers = await this.prisma.labourWorker.findMany({
      where: { companyId },
      include: { contractor: { select: { id: true, code: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const advances = await this.prisma.labourAdvance.groupBy({
      by: ['labourId'],
      where: { companyId },
      _sum: { amount: true, recoveredAmount: true },
    });
    const advMap = new Map(
      advances.map((a) => [
        a.labourId,
        roundMoney(Number(a._sum.amount ?? 0) - Number(a._sum.recoveredAmount ?? 0)),
      ]),
    );

    return workers.map((w) => ({
      ...w,
      outstandingAdvance: advMap.get(w.id) ?? 0,
    }));
  }

  async createWorker(
    companyId: string,
    actorUserId: string,
    dto: {
      code: string;
      fullName: string;
      phone?: string;
      trade: string;
      wageModel: WageModel;
      baseRate: number;
      overtimeHourlyRate?: number;
      contractorId?: string;
      idProofNumber?: string;
    },
  ) {
    const cleanCode = dto.code.trim().toUpperCase();
    const exists = await this.prisma.labourWorker.findUnique({
      where: { companyId_code: { companyId, code: cleanCode } },
    });
    if (exists) {
      throw new ConflictException(`Worker code ${cleanCode} already exists`);
    }
    if (dto.contractorId) {
      const contractor = await this.prisma.labourContractor.findFirst({
        where: { id: dto.contractorId, companyId },
      });
      if (!contractor) {
        throw new NotFoundException('Contractor not found in company');
      }
    }
    const worker = await this.prisma.labourWorker.create({
      data: {
        companyId,
        code: cleanCode,
        fullName: dto.fullName.trim(),
        phone: dto.phone?.trim() || null,
        trade: dto.trade.trim().toUpperCase(),
        wageModel: dto.wageModel,
        baseRate: dto.baseRate,
        overtimeHourlyRate: dto.overtimeHourlyRate ?? 0,
        contractorId: dto.contractorId || null,
        idProofNumber: dto.idProofNumber?.trim() || null,
      },
      include: { contractor: { select: { id: true, code: true, name: true } } },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'LabourWorker',
      entityId: worker.id,
      action: 'CREATED',
      afterData: worker,
    });
    return { ...worker, outstandingAdvance: 0 };
  }

  // --- Attendance ---
  async listAttendance(
    companyId: string,
    filters: { projectId?: string; siteId?: string; date?: string },
  ) {
    return this.prisma.labourAttendance.findMany({
      where: {
        companyId,
        ...(filters.projectId ? { projectId: filters.projectId } : {}),
        ...(filters.siteId ? { siteId: filters.siteId } : {}),
        ...(filters.date ? { attendanceDate: new Date(`${filters.date}T00:00:00.000Z`) } : {}),
      },
      include: {
        labour: { select: { id: true, code: true, fullName: true, trade: true, wageModel: true } },
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ attendanceDate: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });
  }

  async recordAttendance(
    companyId: string,
    actorUserId: string,
    dto: {
      projectId: string;
      siteId: string;
      labourId: string;
      attendanceDate: string;
      status: AttendanceStatus;
      regularHours?: number;
      overtimeHours?: number;
      notes?: string;
    },
  ) {
    await this.verifyProjectSite(companyId, dto.projectId, dto.siteId);
    const worker = await this.prisma.labourWorker.findFirst({
      where: { id: dto.labourId, companyId, isActive: true },
    });
    if (!worker) {
      throw new NotFoundException('Active labour worker not found in company');
    }

    const attDate = new Date(`${dto.attendanceDate.slice(0, 10)}T00:00:00.000Z`);

    // Duplicate prevention on same site+date
    const sameSiteDuplicate = await this.prisma.labourAttendance.findUnique({
      where: {
        companyId_labourId_siteId_attendanceDate: {
          companyId,
          labourId: dto.labourId,
          siteId: dto.siteId,
          attendanceDate: attDate,
        },
      },
    });
    if (sameSiteDuplicate) {
      throw new ConflictException(
        `Duplicate attendance blocked: ${worker.fullName} already has attendance on ${dto.attendanceDate.slice(0, 10)} at this site`,
      );
    }

    // Cross-site duplicate prevention for working statuses
    if (dto.status !== AttendanceStatus.ABSENT) {
      const otherSiteAtt = await this.prisma.labourAttendance.findFirst({
        where: {
          companyId,
          labourId: dto.labourId,
          attendanceDate: attDate,
          status: { not: AttendanceStatus.ABSENT },
        },
        include: { site: { select: { name: true } } },
      });
      if (otherSiteAtt) {
        throw new ConflictException(
          `Cross-site duplicate blocked: ${worker.fullName} is already marked ${otherSiteAtt.status} at ${otherSiteAtt.site.name} on ${dto.attendanceDate.slice(0, 10)}`,
        );
      }
    }

    const defaultRegularHours =
      dto.status === AttendanceStatus.ABSENT
        ? 0
        : dto.status === AttendanceStatus.HALF_DAY
          ? 4
          : 8;

    const regHours =
      dto.status === AttendanceStatus.ABSENT
        ? 0
        : Number(dto.regularHours ?? defaultRegularHours);
    const otHours =
      dto.status === AttendanceStatus.ABSENT ? 0 : Number(dto.overtimeHours ?? 0);

    if (regHours < 0 || otHours < 0) {
      throw new BadRequestException('Hours cannot be negative');
    }
    if (otHours > 16) {
      throw new BadRequestException(
        `Overtime hours (${otHours}h) cannot exceed 16 hours in a single day. Please enter overtime hours, not rupee amounts.`,
      );
    }
    if (regHours + otHours > 24) {
      throw new BadRequestException(
        `Total hours (${regHours + otHours}h) cannot exceed 24 hours in a single day.`,
      );
    }

    const record = await this.prisma.labourAttendance.create({
      data: {
        companyId,
        projectId: dto.projectId,
        siteId: dto.siteId,
        labourId: dto.labourId,
        attendanceDate: attDate,
        status: dto.status,
        regularHours: regHours,
        overtimeHours: otHours,
        notes: dto.notes?.trim() || null,
        recordedById: actorUserId,
      },
      include: {
        labour: { select: { id: true, code: true, fullName: true, trade: true, wageModel: true } },
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'LabourAttendance',
      entityId: record.id,
      action: 'CREATED',
      afterData: record,
    });

    return record;
  }

  async updateAttendance(
    companyId: string,
    actorUserId: string,
    id: string,
    dto: {
      status?: AttendanceStatus;
      regularHours?: number;
      overtimeHours?: number;
      notes?: string;
    },
  ) {
    const existing = await this.prisma.labourAttendance.findFirst({
      where: { id, companyId },
    });
    if (!existing) {
      throw new NotFoundException('Attendance record not found');
    }

    const nextStatus = dto.status ?? existing.status;
    const defaultRegular =
      nextStatus === AttendanceStatus.ABSENT
        ? 0
        : nextStatus === AttendanceStatus.HALF_DAY
          ? 4
          : 8;
    const nextReg =
      nextStatus === AttendanceStatus.ABSENT
        ? 0
        : Number(dto.regularHours ?? (dto.status && dto.status !== existing.status ? defaultRegular : existing.regularHours));
    const nextOt =
      nextStatus === AttendanceStatus.ABSENT
        ? 0
        : Number(dto.overtimeHours ?? existing.overtimeHours);

    if (nextReg < 0 || nextOt < 0) {
      throw new BadRequestException('Hours cannot be negative');
    }
    if (nextOt > 16) {
      throw new BadRequestException(
        `Overtime hours (${nextOt}h) cannot exceed 16 hours in a single day.`,
      );
    }
    if (nextReg + nextOt > 24) {
      throw new BadRequestException(
        `Total hours (${nextReg + nextOt}h) cannot exceed 24 hours in a single day.`,
      );
    }

    const updated = await this.prisma.labourAttendance.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        regularHours: nextReg,
        overtimeHours: nextOt,
        notes: dto.notes !== undefined ? dto.notes.trim() || null : existing.notes,
      },
      include: {
        labour: { select: { id: true, code: true, fullName: true, trade: true, wageModel: true } },
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'LabourAttendance',
      entityId: updated.id,
      action: 'UPDATED',
      beforeData: existing,
      afterData: updated,
    });

    return updated;
  }

  // --- Work Measurements ---
  async listMeasurements(companyId: string, projectId?: string, siteId?: string) {
    return this.prisma.labourWorkMeasurement.findMany({
      where: {
        companyId,
        ...(projectId ? { projectId } : {}),
        ...(siteId ? { siteId } : {}),
      },
      include: {
        labour: { select: { id: true, code: true, fullName: true, trade: true, wageModel: true } },
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ workDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createMeasurement(
    companyId: string,
    actorUserId: string,
    dto: {
      projectId: string;
      siteId: string;
      labourId: string;
      workDate: string;
      taskDescription: string;
      unit: string;
      quantity: number;
      ratePerUnit: number;
    },
  ) {
    await this.verifyProjectSite(companyId, dto.projectId, dto.siteId);
    const worker = await this.prisma.labourWorker.findFirst({
      where: { id: dto.labourId, companyId },
    });
    if (!worker) {
      throw new NotFoundException('Worker not found in company');
    }
    if (dto.quantity <= 0 || dto.ratePerUnit <= 0) {
      throw new BadRequestException('Quantity and ratePerUnit must be positive');
    }

    const totalAmount = roundMoney(dto.quantity * dto.ratePerUnit);
    const record = await this.prisma.labourWorkMeasurement.create({
      data: {
        companyId,
        projectId: dto.projectId,
        siteId: dto.siteId,
        labourId: dto.labourId,
        workDate: new Date(`${dto.workDate.slice(0, 10)}T00:00:00.000Z`),
        taskDescription: dto.taskDescription.trim(),
        unit: dto.unit.trim().toUpperCase(),
        quantity: dto.quantity,
        ratePerUnit: dto.ratePerUnit,
        totalAmount,
        verifiedById: actorUserId,
      },
      include: {
        labour: { select: { id: true, code: true, fullName: true, trade: true } },
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'LabourWorkMeasurement',
      entityId: record.id,
      action: 'CREATED',
      afterData: record,
    });
    return record;
  }

  // --- Wage Calculation & Approval ---
  async listWageRuns(companyId: string) {
    return this.prisma.wagePeriodRun.findMany({
      where: { companyId },
      include: {
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
        items: {
          include: {
            labour: { select: { id: true, code: true, fullName: true, trade: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async calculateWageRun(
    companyId: string,
    actorUserId: string,
    dto: {
      projectId: string;
      siteId: string;
      periodStart: string;
      periodEnd: string;
    },
  ) {
    await this.verifyProjectSite(companyId, dto.projectId, dto.siteId);
    const startDate = new Date(`${dto.periodStart.slice(0, 10)}T00:00:00.000Z`);
    const endDate = new Date(`${dto.periodEnd.slice(0, 10)}T00:00:00.000Z`);
    if (endDate < startDate) {
      throw new BadRequestException('periodEnd cannot be earlier than periodStart');
    }

    // Check overlapping approved/posted wage runs for same site
    const overlapping = await this.prisma.wagePeriodRun.findFirst({
      where: {
        companyId,
        siteId: dto.siteId,
        status: { in: ['APPROVED', 'POSTED'] },
        periodStart: { lte: endDate },
        periodEnd: { gte: startDate },
      },
    });
    if (overlapping) {
      throw new ConflictException(
        `Overlapping approved wage run ${overlapping.runNumber} already exists for this site and period`,
      );
    }

    const [attendances, measurements, advances] = await Promise.all([
      this.prisma.labourAttendance.findMany({
        where: {
          companyId,
          projectId: dto.projectId,
          siteId: dto.siteId,
          attendanceDate: { gte: startDate, lte: endDate },
          status: { not: AttendanceStatus.ABSENT },
        },
        include: { labour: true },
      }),
      this.prisma.labourWorkMeasurement.findMany({
        where: {
          companyId,
          projectId: dto.projectId,
          siteId: dto.siteId,
          workDate: { gte: startDate, lte: endDate },
        },
        include: { labour: true },
      }),
      this.prisma.labourAdvance.findMany({
        where: { companyId },
      }),
    ]);

    const workerMap = new Map<string, any>();
    for (const att of attendances) {
      workerMap.set(att.labourId, att.labour);
    }
    for (const m of measurements) {
      workerMap.set(m.labourId, m.labour);
    }
    if (workerMap.size === 0) {
      throw new BadRequestException(
        'No attendance or piece-rate work measurements found for this project/site and date range',
      );
    }

    const advanceRemainingByWorker = new Map<string, number>();
    for (const adv of advances) {
      const rem = roundMoney(Number(adv.amount) - Number(adv.recoveredAmount));
      if (rem > 0) {
        advanceRemainingByWorker.set(
          adv.labourId,
          roundMoney((advanceRemainingByWorker.get(adv.labourId) ?? 0) + rem),
        );
      }
    }

    const itemsToCreate: Array<{
      companyId: string;
      labourId: string;
      wageModel: WageModel;
      daysWorked: number;
      hoursWorked: number;
      overtimeHours: number;
      pieceUnitsAmount: number;
      regularPay: number;
      overtimePay: number;
      grossPay: number;
      advanceDeduction: number;
      otherDeduction: number;
      netPayable: number;
    }> = [];

    let totalGross = 0;
    let totalDeductions = 0;
    let totalNet = 0;

    for (const [labourId, worker] of workerMap.entries()) {
      const workerAtts = attendances.filter((a) => a.labourId === labourId);
      const workerMeas = measurements.filter((m) => m.labourId === labourId);

      const daysWorked = workerAtts.reduce((sum, a) => {
        if (a.status === AttendanceStatus.HALF_DAY) return sum + 0.5;
        return sum + 1;
      }, 0);
      const hoursWorked = roundMoney(
        workerAtts.reduce((sum, a) => sum + Number(a.regularHours), 0),
      );
      const overtimeHours = roundMoney(
        workerAtts.reduce((sum, a) => sum + Number(a.overtimeHours), 0),
      );
      const pieceUnitsAmount = roundMoney(
        workerMeas.reduce((sum, m) => sum + Number(m.totalAmount), 0),
      );

      const baseRate = Number(worker.baseRate);
      const otRate = Number(worker.overtimeHourlyRate);
      const overtimePay = roundMoney(overtimeHours * otRate);

      let regularPay = 0;
      if (worker.wageModel === WageModel.DAILY) {
        regularPay = roundMoney(daysWorked * baseRate);
      } else if (worker.wageModel === WageModel.HOURLY) {
        regularPay = roundMoney(hoursWorked * baseRate);
      } else if (worker.wageModel === WageModel.PIECE_RATE) {
        regularPay = pieceUnitsAmount;
      } else if (worker.wageModel === WageModel.MONTHLY) {
        regularPay = roundMoney((daysWorked / 30) * baseRate);
      }

      const grossPay = roundMoney(regularPay + overtimePay);
      const unrecoveredAdv = advanceRemainingByWorker.get(labourId) ?? 0;
      const advanceDeduction = roundMoney(Math.min(grossPay, unrecoveredAdv));
      const netPayable = roundMoney(grossPay - advanceDeduction);

      totalGross = roundMoney(totalGross + grossPay);
      totalDeductions = roundMoney(totalDeductions + advanceDeduction);
      totalNet = roundMoney(totalNet + netPayable);

      itemsToCreate.push({
        companyId,
        labourId,
        wageModel: worker.wageModel,
        daysWorked,
        hoursWorked,
        overtimeHours,
        pieceUnitsAmount,
        regularPay,
        overtimePay,
        grossPay,
        advanceDeduction,
        otherDeduction: 0,
        netPayable,
      });
    }

    const runCount = await this.prisma.wagePeriodRun.count({ where: { companyId } });
    const runNumber = `WAGE-${String(runCount + 1).padStart(5, '0')}`;

    const wageRun = await this.prisma.wagePeriodRun.create({
      data: {
        companyId,
        runNumber,
        projectId: dto.projectId,
        siteId: dto.siteId,
        periodStart: startDate,
        periodEnd: endDate,
        status: 'DRAFT',
        totalGross,
        totalDeductions,
        totalNet,
        createdById: actorUserId,
        items: { create: itemsToCreate },
      },
      include: {
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
        items: { include: { labour: { select: { id: true, code: true, fullName: true } } } },
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'WagePeriodRun',
      entityId: wageRun.id,
      action: 'CALCULATED_DRAFT',
      afterData: { runNumber: wageRun.runNumber, totalGross, totalDeductions, totalNet },
    });

    return wageRun;
  }

  async approveWageRun(
    companyId: string,
    actorUserId: string,
    wageRunId: string,
  ) {
    const approved = await this.prisma.$transaction(async (tx) => {
      const run = await tx.wagePeriodRun.findFirst({
        where: { id: wageRunId, companyId },
        include: { items: { include: { labour: true } } },
      });
      if (!run) {
        throw new NotFoundException('Wage run not found');
      }
      if (run.status !== 'DRAFT') {
        throw new BadRequestException(`Wage run is already ${run.status}`);
      }

      // Apply advance recoveries and append labour ledger entries
      for (const item of run.items) {
        await this.appendLedgerEntry(tx, {
          companyId,
          projectId: run.projectId,
          siteId: run.siteId,
          labourId: item.labourId,
          entryType: LabourLedgerEntryType.WAGE_ACCRUED,
          debitAmount: 0,
          creditAmount: Number(item.grossPay),
          referenceType: 'WagePeriodRun',
          referenceId: run.id,
          description: `Wage accrued (${run.runNumber})`,
        });

        let toRecover = roundMoney(Number(item.advanceDeduction));
        if (toRecover > 0) {
          const openAdvances = await tx.labourAdvance.findMany({
            where: { companyId, labourId: item.labourId },
            orderBy: { advanceDate: 'asc' },
          });
          for (const adv of openAdvances) {
            if (toRecover <= 0) break;
            const remaining = roundMoney(Number(adv.amount) - Number(adv.recoveredAmount));
            if (remaining <= 0) continue;
            const apply = roundMoney(Math.min(remaining, toRecover));
            await tx.labourAdvance.update({
              where: { id: adv.id },
              data: { recoveredAmount: roundMoney(Number(adv.recoveredAmount) + apply) },
            });
            toRecover = roundMoney(toRecover - apply);
          }

          await this.appendLedgerEntry(tx, {
            companyId,
            projectId: run.projectId,
            siteId: run.siteId,
            labourId: item.labourId,
            entryType: LabourLedgerEntryType.ADVANCE_RECOVERED,
            debitAmount: 0,
            creditAmount: 0,
            referenceType: 'WagePeriodRun',
            referenceId: run.id,
            description: `Advance of INR ${item.advanceDeduction} settled against ${run.runNumber}`,
          });
        }

        if (Number(item.netPayable) === 0) {
          await tx.wageSheetItem.update({
            where: { id: item.id },
            data: { status: 'PAID' },
          });
        }
      }

      const journal = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: new Date(),
          projectId: run.projectId,
          siteId: run.siteId,
          sourceType: 'WAGE_RUN',
          sourceId: run.id,
          narration: `Labour Wage Approval ${run.runNumber}`,
          createdById: actorUserId,
          lines: [
            { accountCode: '5001', debit: Number(run.totalGross), credit: 0 },
            { accountCode: '1150', debit: 0, credit: Number(run.totalDeductions) },
            { accountCode: '2002', debit: 0, credit: Number(run.totalNet) },
          ],
        },
        tx,
      );

      const updated = await tx.wagePeriodRun.update({
        where: { id: run.id },
        data: {
          status: 'APPROVED',
          approvedById: actorUserId,
          approvedAt: new Date(),
          journalEntryId: journal.id,
        },
        include: {
          project: { select: { id: true, code: true, name: true } },
          site: { select: { id: true, code: true, name: true } },
          items: { include: { labour: { select: { id: true, code: true, fullName: true } } } },
        },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'WagePeriodRun',
          entityId: run.id,
          action: 'APPROVED',
          afterData: { runNumber: run.runNumber, journalEntryId: journal.id },
        },
        tx,
      );

      return updated;
    });

    await this.queue.enqueue(
      'notifications',
      'WAGE_RUN_APPROVED',
      { wageRunId: approved.id, runNumber: approved.runNumber },
      companyId,
    );

    return approved;
  }

  // --- Advances & Payments ---
  async issueAdvance(
    companyId: string,
    actorUserId: string,
    dto: {
      projectId: string;
      siteId: string;
      labourId: string;
      advanceDate: string;
      amount: number;
      paymentMode: PaymentMode;
      referenceNo?: string;
      notes?: string;
    },
  ) {
    if (dto.amount <= 0) {
      throw new BadRequestException('Advance amount must be positive');
    }
    return this.prisma.$transaction(async (tx) => {
      await this.verifyProjectSite(companyId, dto.projectId, dto.siteId, tx);
      const worker = await tx.labourWorker.findFirst({
        where: { id: dto.labourId, companyId },
      });
      if (!worker) {
        throw new NotFoundException('Worker not found in company');
      }

      const advDate = new Date(`${dto.advanceDate.slice(0, 10)}T00:00:00.000Z`);
      const advance = await tx.labourAdvance.create({
        data: {
          companyId,
          projectId: dto.projectId,
          siteId: dto.siteId,
          labourId: dto.labourId,
          advanceDate: advDate,
          amount: roundMoney(dto.amount),
          paymentMode: dto.paymentMode,
          referenceNo: dto.referenceNo?.trim() || null,
          notes: dto.notes?.trim() || null,
          createdById: actorUserId,
        },
      });

      await this.appendLedgerEntry(tx, {
        companyId,
        projectId: dto.projectId,
        siteId: dto.siteId,
        labourId: dto.labourId,
        entryType: LabourLedgerEntryType.ADVANCE_GIVEN,
        debitAmount: Number(advance.amount),
        creditAmount: 0,
        referenceType: 'LabourAdvance',
        referenceId: advance.id,
        description: `Advance paid (${dto.paymentMode})`,
      });

      const creditAccount = dto.paymentMode === PaymentMode.CASH ? '1001' : '1002';
      const journal = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: advDate,
          projectId: dto.projectId,
          siteId: dto.siteId,
          sourceType: 'LABOUR_ADVANCE',
          sourceId: advance.id,
          narration: `Labour advance to ${worker.fullName}`,
          createdById: actorUserId,
          lines: [
            { accountCode: '1150', debit: Number(advance.amount), credit: 0 },
            { accountCode: creditAccount, debit: 0, credit: Number(advance.amount) },
          ],
        },
        tx,
      );

      const updated = await tx.labourAdvance.update({
        where: { id: advance.id },
        data: { journalEntryId: journal.id },
        include: { labour: { select: { id: true, code: true, fullName: true } } },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'LabourAdvance',
          entityId: advance.id,
          action: 'ISSUED',
          afterData: updated,
        },
        tx,
      );

      return updated;
    });
  }

  async recordWagePayment(
    companyId: string,
    actorUserId: string,
    dto: {
      wageSheetItemId: string;
      paymentDate: string;
      amount: number;
      paymentMode: PaymentMode;
      referenceNo?: string;
      idempotencyKey?: string;
      notes?: string;
    },
  ) {
    if (dto.amount <= 0) {
      throw new BadRequestException('Payment amount must be positive');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.idempotencyKey) {
        const duplicate = await tx.labourPayment.findUnique({
          where: {
            companyId_idempotencyKey: {
              companyId,
              idempotencyKey: dto.idempotencyKey,
            },
          },
        });
        if (duplicate) {
          throw new ConflictException('Duplicate payment blocked (idempotencyKey already used)');
        }
      }

      const item = await tx.wageSheetItem.findFirst({
        where: { id: dto.wageSheetItemId, companyId },
        include: { wageRun: true, labour: true },
      });
      if (!item) {
        throw new NotFoundException('Wage sheet item not found');
      }
      if (item.wageRun.status !== 'APPROVED' && item.wageRun.status !== 'POSTED') {
        throw new BadRequestException('Cannot pay against an unapproved wage run');
      }

      const remainingPayable = roundMoney(
        Number(item.netPayable) - Number(item.paidAmount),
      );
      if (remainingPayable <= 0) {
        throw new ConflictException('Duplicate payment blocked: wage item is already fully paid');
      }
      if (roundMoney(dto.amount) > remainingPayable) {
        throw new BadRequestException(
          `Overpayment blocked: requested ${dto.amount}, remaining payable is ${remainingPayable}`,
        );
      }

      const payDate = new Date(`${dto.paymentDate.slice(0, 10)}T00:00:00.000Z`);
      const payment = await tx.labourPayment.create({
        data: {
          companyId,
          projectId: item.wageRun.projectId,
          siteId: item.wageRun.siteId,
          labourId: item.labourId,
          wageSheetItemId: item.id,
          paymentDate: payDate,
          amount: roundMoney(dto.amount),
          paymentMode: dto.paymentMode,
          referenceNo: dto.referenceNo?.trim() || null,
          idempotencyKey: dto.idempotencyKey?.trim() || null,
          notes: dto.notes?.trim() || null,
          paidById: actorUserId,
        },
      });

      const newPaid = roundMoney(Number(item.paidAmount) + Number(payment.amount));
      const newStatus =
        newPaid >= roundMoney(Number(item.netPayable)) ? 'PAID' : 'PARTIALLY_PAID';

      await tx.wageSheetItem.update({
        where: { id: item.id },
        data: { paidAmount: newPaid, status: newStatus },
      });

      await this.appendLedgerEntry(tx, {
        companyId,
        projectId: item.wageRun.projectId,
        siteId: item.wageRun.siteId,
        labourId: item.labourId,
        entryType: LabourLedgerEntryType.WAGE_PAYMENT,
        debitAmount: Number(payment.amount),
        creditAmount: 0,
        referenceType: 'LabourPayment',
        referenceId: payment.id,
        description: `Wage payment for ${item.wageRun.runNumber} (${dto.paymentMode})`,
      });

      const creditAccount = dto.paymentMode === PaymentMode.CASH ? '1001' : '1002';
      const journal = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: payDate,
          projectId: item.wageRun.projectId,
          siteId: item.wageRun.siteId,
          sourceType: 'LABOUR_PAYMENT',
          sourceId: payment.id,
          narration: `Wage payment to ${item.labour.fullName} (${item.wageRun.runNumber})`,
          createdById: actorUserId,
          lines: [
            { accountCode: '2002', debit: Number(payment.amount), credit: 0 },
            { accountCode: creditAccount, debit: 0, credit: Number(payment.amount) },
          ],
        },
        tx,
      );

      const updated = await tx.labourPayment.update({
        where: { id: payment.id },
        data: { journalEntryId: journal.id },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'LabourPayment',
          entityId: payment.id,
          action: 'PAID',
          afterData: { ...updated, newStatus },
        },
        tx,
      );

      return { payment: updated, itemStatus: newStatus, remainingPayable: roundMoney(Number(item.netPayable) - newPaid) };
    });
  }

  async recordDirectPayment(
    companyId: string,
    actorUserId: string,
    dto: {
      labourId: string;
      siteId?: string;
      projectId?: string;
      paymentDate: string;
      amount: number;
      paymentMode: PaymentMode;
      referenceNo?: string;
      idempotencyKey?: string;
      notes?: string;
    },
  ) {
    if (dto.idempotencyKey) {
      const existing = await this.prisma.labourPayment.findFirst({
        where: { companyId, idempotencyKey: dto.idempotencyKey },
      });
      if (existing) {
        return { payment: existing, duplicatePrevented: true };
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const worker = await tx.labourWorker.findFirst({
        where: { id: dto.labourId, companyId },
      });
      if (!worker) {
        throw new NotFoundException('Worker not found');
      }

      let resolvedSiteId = dto.siteId || '';
      let resolvedProjectId = dto.projectId || '';

      if (resolvedSiteId) {
        const site = await tx.site.findFirst({
          where: { id: resolvedSiteId, companyId },
          select: { id: true, projectId: true },
        });
        if (!site) {
          throw new NotFoundException('Site not found');
        }
        if (!resolvedProjectId) {
          resolvedProjectId = site.projectId;
        }
      } else {
        const latestAtt = await tx.labourAttendance.findFirst({
          where: { companyId, labourId: worker.id },
          orderBy: { attendanceDate: 'desc' },
          select: { siteId: true, projectId: true },
        });
        if (latestAtt) {
          resolvedSiteId = latestAtt.siteId;
          resolvedProjectId = resolvedProjectId || latestAtt.projectId;
        } else {
          const fallbackSite = await tx.site.findFirst({
            where: { companyId, isActive: true },
            orderBy: { createdAt: 'asc' },
            select: { id: true, projectId: true },
          });
          if (!fallbackSite) {
            throw new BadRequestException('Select a site before recording a worker payment');
          }
          resolvedSiteId = fallbackSite.id;
          resolvedProjectId = resolvedProjectId || fallbackSite.projectId;
        }
      }

      const payDate = new Date(`${dto.paymentDate.slice(0, 10)}T00:00:00.000Z`);
      const amount = roundMoney(dto.amount);

      const payment = await tx.labourPayment.create({
        data: {
          companyId,
          projectId: resolvedProjectId,
          siteId: resolvedSiteId,
          labourId: worker.id,
          wageSheetItemId: null,
          paymentDate: payDate,
          amount,
          paymentMode: dto.paymentMode,
          referenceNo: dto.referenceNo?.trim() || null,
          idempotencyKey: dto.idempotencyKey?.trim() || null,
          notes: dto.notes?.trim() || 'Manual direct wage payment',
          paidById: actorUserId,
        },
      });

      await this.appendLedgerEntry(tx, {
        companyId,
        projectId: resolvedProjectId,
        siteId: resolvedSiteId,
        labourId: worker.id,
        entryType: LabourLedgerEntryType.WAGE_PAYMENT,
        debitAmount: amount,
        creditAmount: 0,
        referenceType: 'LabourPayment',
        referenceId: payment.id,
        description: `Manual direct payment to ${worker.fullName} (${dto.paymentMode})`,
      });

      const creditAccount = dto.paymentMode === PaymentMode.CASH ? '1001' : '1002';
      const journal = await this.accounting.postBalancedJournal(
        {
          companyId,
          entryDate: payDate,
          projectId: resolvedProjectId,
          siteId: resolvedSiteId,
          sourceType: 'LABOUR_PAYMENT',
          sourceId: payment.id,
          narration: `Manual wage payment to ${worker.fullName} (${dto.paymentMode})`,
          createdById: actorUserId,
          lines: [
            { accountCode: '5001', debit: amount, credit: 0 },
            { accountCode: creditAccount, debit: 0, credit: amount },
          ],
        },
        tx,
      );

      const updated = await tx.labourPayment.update({
        where: { id: payment.id },
        data: { journalEntryId: journal.id },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'LabourPayment',
          entityId: payment.id,
          action: 'MANUAL_PAID',
          afterData: updated,
        },
        tx,
      );

      return { payment: updated };
    });
  }

  async getLabourLedger(companyId: string, labourId: string) {
    const worker = await this.prisma.labourWorker.findFirst({
      where: { id: labourId, companyId },
      include: { contractor: true },
    });
    if (!worker) {
      throw new NotFoundException('Worker not found');
    }
    const [entries, advances, payments] = await Promise.all([
      this.prisma.labourLedgerEntry.findMany({
        where: { companyId, labourId },
        include: {
          project: { select: { code: true, name: true } },
          site: { select: { code: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.labourAdvance.findMany({
        where: { companyId, labourId },
        orderBy: { advanceDate: 'desc' },
      }),
      this.prisma.labourPayment.findMany({
        where: { companyId, labourId },
        orderBy: { paymentDate: 'desc' },
      }),
    ]);

    return { worker, entries, advances, payments };
  }

  async getWeeklyReport(
    companyId: string,
    filters: { fromDate?: string; toDate?: string; siteId?: string; search?: string },
  ) {
    const today = new Date();
    const defaultTo = today.toISOString().slice(0, 10);
    const defaultFromObj = new Date(today);
    defaultFromObj.setUTCDate(defaultFromObj.getUTCDate() - 6);
    const defaultFrom = defaultFromObj.toISOString().slice(0, 10);

    const fromStr = (filters.fromDate || defaultFrom).slice(0, 10);
    const toStr = (filters.toDate || defaultTo).slice(0, 10);
    const startDate = new Date(`${fromStr}T00:00:00.000Z`);
    const endDate = new Date(`${toStr}T00:00:00.000Z`);
    if (endDate < startDate) {
      throw new BadRequestException('toDate cannot be earlier than fromDate');
    }

    const totalDaysInPeriod = Math.max(
      1,
      Math.round((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1,
    );

    const [workers, attendances, measurements, advances, paymentsInPeriod, sites] =
      await Promise.all([
        this.prisma.labourWorker.findMany({
          where: { companyId, isActive: true },
          include: { contractor: { select: { id: true, code: true, name: true } } },
          orderBy: { fullName: 'asc' },
        }),
        this.prisma.labourAttendance.findMany({
          where: {
            companyId,
            attendanceDate: { gte: startDate, lte: endDate },
            ...(filters.siteId ? { siteId: filters.siteId } : {}),
          },
          include: {
            project: { select: { id: true, code: true, name: true } },
            site: { select: { id: true, code: true, name: true } },
          },
          orderBy: { attendanceDate: 'asc' },
        }),
        this.prisma.labourWorkMeasurement.findMany({
          where: {
            companyId,
            workDate: { gte: startDate, lte: endDate },
            ...(filters.siteId ? { siteId: filters.siteId } : {}),
          },
          include: {
            project: { select: { id: true, code: true, name: true } },
            site: { select: { id: true, code: true, name: true } },
          },
        }),
        this.prisma.labourAdvance.findMany({
          where: { companyId },
        }),
        this.prisma.labourPayment.findMany({
          where: {
            companyId,
            paymentDate: { gte: startDate, lte: endDate },
            ...(filters.siteId ? { siteId: filters.siteId } : {}),
          },
        }),
        this.prisma.site.findMany({
          where: { companyId, isActive: true },
          select: { id: true, code: true, name: true, projectId: true, project: { select: { code: true, name: true } } },
          orderBy: { name: 'asc' },
        }),
      ]);

    const searchQ = (filters.search || '').trim().toLowerCase();

    const rows = workers
      .filter((w) => {
        if (!searchQ) return true;
        return (
          w.fullName.toLowerCase().includes(searchQ) ||
          w.code.toLowerCase().includes(searchQ) ||
          w.trade.toLowerCase().includes(searchQ) ||
          (w.contractor?.name || '').toLowerCase().includes(searchQ)
        );
      })
      .map((w) => {
        const wAtts = attendances.filter((a) => a.labourId === w.id);
        const wMeas = measurements.filter((m) => m.labourId === w.id);
        const wAdvs = advances.filter((a) => a.labourId === w.id);
        const wPays = paymentsInPeriod.filter((p) => p.labourId === w.id);

        if (filters.siteId && wAtts.length === 0 && wMeas.length === 0) {
          return null;
        }

        let daysWorked = 0;
        let halfDays = 0;
        let absentMarkedDays = 0;
        let hoursWorked = 0;
        let overtimeHours = 0;

        const workedDateSet = new Set<string>();
        const siteMap = new Map<
          string,
          {
            siteId: string;
            siteCode: string;
            siteName: string;
            projectCode: string;
            projectName: string;
            days: number;
            absentDays: number;
            hours: number;
            otHours: number;
          }
        >();

        const dailyLog = wAtts.map((a) => {
          const dateStr = a.attendanceDate.toISOString().slice(0, 10);
          workedDateSet.add(dateStr);
          const hrs = Number(a.regularHours || 0);
          const ot = Number(a.overtimeHours || 0);
          const dayDelta =
            a.status === AttendanceStatus.ABSENT ? 0 : a.status === AttendanceStatus.HALF_DAY ? 0.5 : 1;

          if (a.status === AttendanceStatus.ABSENT) {
            absentMarkedDays += 1;
          } else {
            daysWorked += dayDelta;
            if (a.status === AttendanceStatus.HALF_DAY) halfDays += 1;
            hoursWorked += hrs;
            overtimeHours += ot;
          }

          const existingSite = siteMap.get(a.siteId) || {
            siteId: a.siteId,
            siteCode: a.site.code,
            siteName: a.site.name,
            projectCode: a.project.code,
            projectName: a.project.name,
            days: 0,
            absentDays: 0,
            hours: 0,
            otHours: 0,
          };
          if (a.status === AttendanceStatus.ABSENT) {
            existingSite.absentDays += 1;
          } else {
            existingSite.days += dayDelta;
            existingSite.hours = roundMoney(existingSite.hours + hrs);
            existingSite.otHours = roundMoney(existingSite.otHours + ot);
          }
          siteMap.set(a.siteId, existingSite);

          return {
            id: a.id,
            date: dateStr,
            status: a.status,
            projectId: a.projectId,
            siteId: a.siteId,
            siteCode: a.site.code,
            siteName: a.site.name,
            projectCode: a.project.code,
            hours: hrs,
            otHours: ot,
            notes: a.notes || null,
          };
        });

        for (const m of wMeas) {
          if (!siteMap.has(m.siteId)) {
            siteMap.set(m.siteId, {
              siteId: m.siteId,
              siteCode: m.site.code,
              siteName: m.site.name,
              projectCode: m.project.code,
              projectName: m.project.name,
              days: 0,
              absentDays: 0,
              hours: 0,
              otHours: 0,
            });
          }
        }

        // On-call / daily-wage manpower only record days they are called to site; uncalled days are not leave.
        const unmarkedDays = 0;
        const totalLeaveDays = absentMarkedDays;

        const pieceUnitsAmount = roundMoney(wMeas.reduce((s, m) => s + Number(m.totalAmount), 0));
        const baseRate = Number(w.baseRate);
        const otRate = Number(w.overtimeHourlyRate);
        const overtimePay = roundMoney(overtimeHours * otRate);

        let regularPay = 0;
        if (w.wageModel === WageModel.DAILY) {
          regularPay = roundMoney(daysWorked * baseRate);
        } else if (w.wageModel === WageModel.HOURLY) {
          regularPay = roundMoney(hoursWorked * baseRate);
        } else if (w.wageModel === WageModel.PIECE_RATE) {
          regularPay = pieceUnitsAmount;
        } else if (w.wageModel === WageModel.MONTHLY) {
          regularPay = roundMoney((daysWorked / 30) * baseRate);
        }

        const earnedAmount = roundMoney(regularPay + overtimePay);
        const paidInPeriod = roundMoney(wPays.reduce((s, p) => s + Number(p.amount), 0));
        const workBalance = roundMoney(earnedAmount - paidInPeriod);

        const advanceInPeriod = roundMoney(
          wAdvs
            .filter((a) => a.advanceDate >= startDate && a.advanceDate <= endDate)
            .reduce((s, a) => s + Number(a.amount), 0),
        );
        const outstandingAdvance = roundMoney(
          wAdvs.reduce((s, a) => s + Math.max(0, Number(a.amount) - Number(a.recoveredAmount)), 0),
        );

        const advanceDeductionApplicable = Math.min(Math.max(0, workBalance), outstandingAdvance);
        const netPayableAmount = Math.max(0, roundMoney(workBalance - advanceDeductionApplicable));
        const advanceBalanceLeft = Math.max(0, roundMoney(outstandingAdvance - advanceDeductionApplicable));

        return {
          labourId: w.id,
          code: w.code,
          fullName: w.fullName,
          phone: w.phone,
          trade: w.trade,
          wageModel: w.wageModel,
          baseRate,
          otRate,
          regularPay,
          overtimePay,
          contractorName: w.contractor?.name || 'Direct',
          daysWorked,
          halfDays,
          absentMarkedDays,
          unmarkedDays,
          totalLeaveDays,
          hoursWorked: roundMoney(hoursWorked),
          overtimeHours: roundMoney(overtimeHours),
          earnedAmount,
          paidInPeriod,
          workBalance,
          advanceInPeriod,
          outstandingAdvance,
          netPayableAmount,
          advanceBalanceLeft,
          sitesWorked: Array.from(siteMap.values()),
          dailyLog,
        };
      })
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    const summary = {
      workerCount: rows.length,
      workedWorkerCount: rows.filter((r) => r.daysWorked > 0 || r.hoursWorked > 0).length,
      totalDaysWorked: roundMoney(rows.reduce((s, r) => s + r.daysWorked, 0)),
      totalHoursWorked: roundMoney(rows.reduce((s, r) => s + r.hoursWorked, 0)),
      totalOvertimeHours: roundMoney(rows.reduce((s, r) => s + r.overtimeHours, 0)),
      totalLeaveDays: rows.reduce((s, r) => s + r.totalLeaveDays, 0),
      totalEarned: roundMoney(rows.reduce((s, r) => s + r.earnedAmount, 0)),
      totalPaid: roundMoney(rows.reduce((s, r) => s + r.paidInPeriod, 0)),
      totalWorkBalance: roundMoney(rows.reduce((s, r) => s + r.workBalance, 0)),
      totalOutstandingAdvance: roundMoney(rows.reduce((s, r) => s + r.outstandingAdvance, 0)),
      totalNetPayable: roundMoney(rows.reduce((s, r) => s + r.netPayableAmount, 0)),
    };

    return {
      periodStart: fromStr,
      periodEnd: toStr,
      totalDaysInPeriod,
      sites,
      summary,
      rows,
    };
  }
}
