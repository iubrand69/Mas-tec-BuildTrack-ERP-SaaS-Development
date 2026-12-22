import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BillingCycle,
  CompanyStatus,
  Prisma,
  SaasPaymentStatus,
  SubscriptionStatus,
  SupportPriority,
  SupportRequestStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';

function addBillingCycleMonths(start: Date, cycle: BillingCycle): Date {
  const end = new Date(start);
  const months =
    cycle === 'ANNUAL'
      ? 12
      : cycle === 'HALF_YEARLY'
        ? 6
        : cycle === 'QUARTERLY'
          ? 3
          : 1;
  end.setMonth(end.getMonth() + months);
  return end;
}

@Injectable()
export class SaasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getPlatformOverview() {
    // Run in small sequential batches to avoid exhausting Supabase session-mode connection pools
    const companies = await this.prisma.company.findMany({
      include: {
        plan: true,
        _count: { select: { users: true, projects: true, sites: true } },
        saasSubscriptions: {
          include: { plan: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const [plans, subscriptions] = await Promise.all([
      this.prisma.saasPlan.findMany({ orderBy: { monthlyPrice: 'asc' } }),
      this.prisma.saasSubscription.findMany({
        include: { company: true, plan: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const [totalUsers, totalProjects, totalSites] = await Promise.all([
      this.prisma.user.count({ where: { isSuperAdmin: false } }),
      this.prisma.project.count(),
      this.prisma.site.count(),
    ]);

    const [verifiedPaymentsAgg, openSupportRequests, docCount, attachmentCount] =
      await Promise.all([
        this.prisma.saasPaymentRecord.aggregate({
          where: { status: 'VERIFIED' },
          _sum: { amount: true },
        }),
        this.prisma.saasSupportRequest.count({
          where: { status: { in: ['OPEN', 'IN_PROGRESS'] } },
        }),
        this.prisma.documentAccessLog.count(),
        this.prisma.quotationAttachment.count(),
      ]);

    const storageUsedMb = 0;
    const totalStorageLimitMb = subscriptions
      .filter((s) => s.status === 'ACTIVE')
      .reduce((acc, s) => acc + (s.storageLimitMb || 0), 0);

    return {
      metrics: {
        totalCompanies: companies.length,
        activeCompanies: companies.filter((c) => c.status === 'ACTIVE').length,
        suspendedCompanies: companies.filter((c) => c.status === 'SUSPENDED').length,
        totalUsers,
        totalProjects,
        totalSites,
        totalSubscriptions: subscriptions.length,
        activeSubscriptions: subscriptions.filter((s) => s.status === 'ACTIVE').length,
        pendingApprovalSubscriptions: subscriptions.filter(
          (s) => s.status === 'PENDING_APPROVAL',
        ).length,
        pendingPaymentSubscriptions: subscriptions.filter(
          (s) => s.status === 'PENDING_PAYMENT',
        ).length,
        verifiedRevenue: Number(verifiedPaymentsAgg._sum.amount || 0),
        openSupportRequests,
        storageUsedMb,
        totalStorageLimitMb,
        totalAttachments: attachmentCount,
        documentEvents: docCount,
      },
      plans,
      companies,
      recentSubscriptions: subscriptions.slice(0, 10),
    };
  }

  async listUsers(search?: string) {
    const q = search?.trim();
    return this.prisma.user.findMany({
      where: q
        ? {
            OR: [
              { fullName: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
              { company: { name: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : undefined,
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        isActive: true,
        isSuperAdmin: true,
        createdAt: true,
        company: { select: { id: true, code: true, name: true, status: true } },
        role: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async updateUser(
    actorUserId: string,
    targetUserId: string,
    dto: { isActive?: boolean; isSuperAdmin?: boolean },
  ) {
    if (actorUserId === targetUserId && dto.isActive === false) {
      throw new BadRequestException('You cannot deactivate your own Super Admin account.');
    }
    if (actorUserId === targetUserId && dto.isSuperAdmin === false) {
      throw new BadRequestException('You cannot remove your own Super Admin privilege.');
    }
    const existing = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!existing) throw new NotFoundException('User not found');

    const updated = await this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.isSuperAdmin !== undefined ? { isSuperAdmin: dto.isSuperAdmin } : {}),
        ...(dto.isActive === false ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        isSuperAdmin: true,
        companyId: true,
      },
    });

    await this.audit.log({
      companyId: existing.companyId ?? undefined,
      actorUserId,
      entityType: 'User',
      entityId: targetUserId,
      action: 'SAAS_USER_UPDATED',
      beforeData: { isActive: existing.isActive, isSuperAdmin: existing.isSuperAdmin },
      afterData: { isActive: updated.isActive, isSuperAdmin: updated.isSuperAdmin },
    });
    return updated;
  }

  async listPlans() {
    return this.prisma.saasPlan.findMany({
      include: { _count: { select: { companies: true, subscriptions: true } } },
      orderBy: { monthlyPrice: 'asc' },
    });
  }

  async createPlan(
    actorUserId: string,
    dto: {
      code: string;
      name: string;
      monthlyPrice: number;
      quarterlyPrice?: number;
      halfYearlyPrice?: number;
      annualPrice?: number;
      trialDays?: number;
      storageLimitMb?: number;
      maxUsers: number;
      maxProjects: number;
      features?: Record<string, unknown>;
      requiresApproval?: boolean;
      requiresPayment?: boolean;
      isActive?: boolean;
    },
  ) {
    const plan = await this.prisma.saasPlan.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        name: dto.name.trim(),
        monthlyPrice: dto.monthlyPrice,
        quarterlyPrice: dto.quarterlyPrice ?? dto.monthlyPrice * 3,
        halfYearlyPrice: dto.halfYearlyPrice ?? dto.monthlyPrice * 6,
        annualPrice: dto.annualPrice ?? dto.monthlyPrice * 12,
        trialDays: dto.trialDays ?? 14,
        storageLimitMb: dto.storageLimitMb ?? 5120,
        maxUsers: dto.maxUsers,
        maxProjects: dto.maxProjects,
        features: (dto.features ?? {}) as Prisma.InputJsonValue,
        requiresApproval: dto.requiresApproval ?? true,
        requiresPayment: dto.requiresPayment ?? true,
        isActive: dto.isActive ?? true,
      },
    });
    await this.audit.log({
      actorUserId,
      entityType: 'SaasPlan',
      entityId: plan.id,
      action: 'CREATED',
      afterData: plan,
    });
    return plan;
  }

  async updatePlan(
    actorUserId: string,
    planId: string,
    dto: Partial<{
      name: string;
      monthlyPrice: number;
      quarterlyPrice: number;
      halfYearlyPrice: number;
      annualPrice: number;
      trialDays: number;
      storageLimitMb: number;
      maxUsers: number;
      maxProjects: number;
      features: Record<string, unknown>;
      requiresApproval: boolean;
      requiresPayment: boolean;
      isActive: boolean;
    }>,
  ) {
    const existing = await this.prisma.saasPlan.findUnique({ where: { id: planId } });
    if (!existing) throw new NotFoundException('Plan not found');

    const updated = await this.prisma.saasPlan.update({
      where: { id: planId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.monthlyPrice !== undefined ? { monthlyPrice: dto.monthlyPrice } : {}),
        ...(dto.quarterlyPrice !== undefined ? { quarterlyPrice: dto.quarterlyPrice } : {}),
        ...(dto.halfYearlyPrice !== undefined ? { halfYearlyPrice: dto.halfYearlyPrice } : {}),
        ...(dto.annualPrice !== undefined ? { annualPrice: dto.annualPrice } : {}),
        ...(dto.trialDays !== undefined ? { trialDays: dto.trialDays } : {}),
        ...(dto.storageLimitMb !== undefined ? { storageLimitMb: dto.storageLimitMb } : {}),
        ...(dto.maxUsers !== undefined ? { maxUsers: dto.maxUsers } : {}),
        ...(dto.maxProjects !== undefined ? { maxProjects: dto.maxProjects } : {}),
        ...(dto.features !== undefined
          ? { features: dto.features as Prisma.InputJsonValue }
          : {}),
        ...(dto.requiresApproval !== undefined ? { requiresApproval: dto.requiresApproval } : {}),
        ...(dto.requiresPayment !== undefined ? { requiresPayment: dto.requiresPayment } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    await this.audit.log({
      actorUserId,
      entityType: 'SaasPlan',
      entityId: planId,
      action: 'UPDATED',
      beforeData: existing,
      afterData: updated,
    });
    return updated;
  }

  async updateCompanyStatus(
    actorUserId: string,
    companyId: string,
    status: CompanyStatus,
    planId?: string,
  ) {
    const existing = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!existing) {
      throw new NotFoundException('Company not found');
    }
    const updated = await this.prisma.company.update({
      where: { id: companyId },
      data: {
        status,
        ...(planId ? { planId } : {}),
      },
      include: { plan: true },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Company',
      entityId: companyId,
      action: 'SAAS_STATUS_UPDATED',
      beforeData: { status: existing.status, planId: existing.planId },
      afterData: { status: updated.status, planId: updated.planId },
    });
    return updated;
  }

  async listSubscriptions(status?: SubscriptionStatus, billingCycle?: BillingCycle) {
    return this.prisma.saasSubscription.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(billingCycle ? { billingCycle } : {}),
      },
      include: {
        company: { select: { id: true, code: true, name: true, status: true } },
        plan: true,
        payments: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createSubscription(
    actorUserId: string,
    dto: {
      companyId: string;
      planId: string;
      billingCycle: BillingCycle;
      trialDays?: number;
      storageLimitMb?: number;
      featureOverrides?: Record<string, unknown>;
      approvalRequired?: boolean;
      paymentRequired?: boolean;
      notes?: string;
    },
  ) {
    const [company, plan] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: dto.companyId } }),
      this.prisma.saasPlan.findUnique({ where: { id: dto.planId } }),
    ]);
    if (!company) throw new NotFoundException('Company not found');
    if (!plan) throw new NotFoundException('Subscription plan not found');

    const approvalRequired = dto.approvalRequired ?? plan.requiresApproval;
    const paymentRequired = dto.paymentRequired ?? plan.requiresPayment;
    const trialDays = dto.trialDays ?? plan.trialDays;
    const storageLimitMb = dto.storageLimitMb ?? plan.storageLimitMb;

    // Never grant premium ACTIVE access automatically when approval or payment is required
    const initialStatus: SubscriptionStatus = approvalRequired
      ? 'PENDING_APPROVAL'
      : paymentRequired
        ? 'PENDING_PAYMENT'
        : 'ACTIVE';

    const now = new Date();
    const trialEndsAt =
      trialDays > 0 ? new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000) : null;

    const subscription = await this.prisma.saasSubscription.create({
      data: {
        companyId: dto.companyId,
        planId: dto.planId,
        billingCycle: dto.billingCycle,
        status: initialStatus,
        trialDays,
        trialEndsAt,
        storageLimitMb,
        featureOverrides: (dto.featureOverrides ?? {}) as Prisma.InputJsonValue,
        approvalRequired,
        paymentRequired,
        startsAt: initialStatus === 'ACTIVE' ? now : null,
        endsAt:
          initialStatus === 'ACTIVE' ? addBillingCycleMonths(now, dto.billingCycle) : null,
        notes: dto.notes?.trim() || null,
      },
      include: { company: true, plan: true },
    });

    if (initialStatus === 'ACTIVE') {
      await this.prisma.company.update({
        where: { id: dto.companyId },
        data: { planId: dto.planId, status: 'ACTIVE' },
      });
    }

    await this.audit.log({
      companyId: dto.companyId,
      actorUserId,
      entityType: 'SaasSubscription',
      entityId: subscription.id,
      action: 'CREATED',
      afterData: {
        planId: subscription.planId,
        billingCycle: subscription.billingCycle,
        status: subscription.status,
        approvalRequired,
        paymentRequired,
      },
    });

    return subscription;
  }

  async approveSubscription(actorUserId: string, subscriptionId: string) {
    const existing = await this.prisma.saasSubscription.findUnique({
      where: { id: subscriptionId },
    });
    if (!existing) throw new NotFoundException('Subscription not found');

    const now = new Date();
    const canActivate = !existing.paymentRequired || Boolean(existing.paymentVerifiedAt);
    const nextStatus: SubscriptionStatus = canActivate ? 'ACTIVE' : 'PENDING_PAYMENT';

    const updated = await this.prisma.saasSubscription.update({
      where: { id: subscriptionId },
      data: {
        approvedAt: now,
        approvedByUserId: actorUserId,
        status: nextStatus,
        ...(canActivate
          ? {
              startsAt: existing.startsAt ?? now,
              endsAt: existing.endsAt ?? addBillingCycleMonths(now, existing.billingCycle),
            }
          : {}),
      },
      include: { company: true, plan: true },
    });

    if (canActivate) {
      await this.prisma.company.update({
        where: { id: existing.companyId },
        data: { planId: existing.planId, status: 'ACTIVE' },
      });
    }

    await this.audit.log({
      companyId: existing.companyId,
      actorUserId,
      entityType: 'SaasSubscription',
      entityId: subscriptionId,
      action: 'SUBSCRIPTION_APPROVED',
      beforeData: { status: existing.status, approvedAt: existing.approvedAt },
      afterData: { status: updated.status, approvedAt: updated.approvedAt },
    });

    return updated;
  }

  async updateSubscription(
    actorUserId: string,
    subscriptionId: string,
    dto: {
      status?: SubscriptionStatus;
      billingCycle?: BillingCycle;
      trialDays?: number;
      storageLimitMb?: number;
      featureOverrides?: Record<string, unknown>;
      notes?: string;
    },
  ) {
    const existing = await this.prisma.saasSubscription.findUnique({
      where: { id: subscriptionId },
    });
    if (!existing) throw new NotFoundException('Subscription not found');

    if (dto.status === 'ACTIVE') {
      if (existing.approvalRequired && !existing.approvedAt) {
        throw new BadRequestException(
          'Cannot activate subscription before admin approval is completed.',
        );
      }
      if (existing.paymentRequired && !existing.paymentVerifiedAt) {
        throw new BadRequestException(
          'Cannot activate subscription before payment is verified.',
        );
      }
    }

    const now = new Date();
    const cycle = dto.billingCycle ?? existing.billingCycle;
    const trialEndsAt =
      dto.trialDays !== undefined
        ? dto.trialDays > 0
          ? new Date(existing.createdAt.getTime() + dto.trialDays * 24 * 60 * 60 * 1000)
          : null
        : existing.trialEndsAt;

    const updated = await this.prisma.saasSubscription.update({
      where: { id: subscriptionId },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.billingCycle !== undefined ? { billingCycle: dto.billingCycle } : {}),
        ...(dto.trialDays !== undefined ? { trialDays: dto.trialDays, trialEndsAt } : {}),
        ...(dto.storageLimitMb !== undefined ? { storageLimitMb: dto.storageLimitMb } : {}),
        ...(dto.featureOverrides !== undefined
          ? { featureOverrides: dto.featureOverrides as Prisma.InputJsonValue }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes.trim() || null } : {}),
        ...(dto.status === 'ACTIVE'
          ? {
              startsAt: existing.startsAt ?? now,
              endsAt: existing.endsAt ?? addBillingCycleMonths(now, cycle),
            }
          : {}),
      },
      include: { company: true, plan: true },
    });

    if (dto.status === 'ACTIVE') {
      await this.prisma.company.update({
        where: { id: existing.companyId },
        data: { planId: existing.planId, status: 'ACTIVE' },
      });
    } else if (dto.status === 'SUSPENDED') {
      await this.prisma.company.update({
        where: { id: existing.companyId },
        data: { status: 'SUSPENDED' },
      });
    }

    await this.audit.log({
      companyId: existing.companyId,
      actorUserId,
      entityType: 'SaasSubscription',
      entityId: subscriptionId,
      action: 'SUBSCRIPTION_UPDATED',
      beforeData: {
        status: existing.status,
        billingCycle: existing.billingCycle,
        storageLimitMb: existing.storageLimitMb,
        trialDays: existing.trialDays,
      },
      afterData: {
        status: updated.status,
        billingCycle: updated.billingCycle,
        storageLimitMb: updated.storageLimitMb,
        trialDays: updated.trialDays,
      },
    });

    return updated;
  }

  async listPayments(status?: SaasPaymentStatus) {
    return this.prisma.saasPaymentRecord.findMany({
      where: status ? { status } : undefined,
      include: {
        company: { select: { id: true, code: true, name: true } },
        subscription: {
          select: { id: true, status: true, billingCycle: true, plan: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createPayment(
    actorUserId: string,
    dto: {
      subscriptionId: string;
      amount: number;
      billingCycle?: BillingCycle;
      paymentMethod?: string;
      referenceNo?: string;
      status?: SaasPaymentStatus;
      notes?: string;
    },
  ) {
    const subscription = await this.prisma.saasSubscription.findUnique({
      where: { id: dto.subscriptionId },
    });
    if (!subscription) throw new NotFoundException('Subscription not found');

    const status = dto.status ?? 'PENDING';
    const now = new Date();

    const payment = await this.prisma.saasPaymentRecord.create({
      data: {
        subscriptionId: subscription.id,
        companyId: subscription.companyId,
        amount: dto.amount,
        billingCycle: dto.billingCycle ?? subscription.billingCycle,
        paymentMethod: dto.paymentMethod?.trim() || 'BANK_TRANSFER',
        referenceNo: dto.referenceNo?.trim() || null,
        status,
        paidAt: status === 'VERIFIED' ? now : null,
        verifiedByUserId: status === 'VERIFIED' ? actorUserId : null,
        verifiedAt: status === 'VERIFIED' ? now : null,
        notes: dto.notes?.trim() || null,
      },
      include: { company: true, subscription: true },
    });

    if (status === 'VERIFIED') {
      await this.applyVerifiedPaymentToSubscription(actorUserId, subscription.id);
    }

    await this.audit.log({
      companyId: subscription.companyId,
      actorUserId,
      entityType: 'SaasPaymentRecord',
      entityId: payment.id,
      action: 'PAYMENT_RECORDED',
      afterData: {
        subscriptionId: subscription.id,
        amount: dto.amount,
        status,
        referenceNo: payment.referenceNo,
      },
    });

    return payment;
  }

  async updatePaymentStatus(
    actorUserId: string,
    paymentId: string,
    status: SaasPaymentStatus,
    notes?: string,
  ) {
    const existing = await this.prisma.saasPaymentRecord.findUnique({
      where: { id: paymentId },
    });
    if (!existing) throw new NotFoundException('Payment record not found');

    const now = new Date();
    const updated = await this.prisma.saasPaymentRecord.update({
      where: { id: paymentId },
      data: {
        status,
        ...(status === 'VERIFIED'
          ? {
              paidAt: existing.paidAt ?? now,
              verifiedByUserId: actorUserId,
              verifiedAt: now,
            }
          : {}),
        ...(notes !== undefined ? { notes: notes.trim() || null } : {}),
      },
      include: { company: true, subscription: true },
    });

    if (status === 'VERIFIED') {
      await this.applyVerifiedPaymentToSubscription(actorUserId, existing.subscriptionId);
    }

    await this.audit.log({
      companyId: existing.companyId,
      actorUserId,
      entityType: 'SaasPaymentRecord',
      entityId: paymentId,
      action: 'PAYMENT_STATUS_UPDATED',
      beforeData: { status: existing.status },
      afterData: { status: updated.status },
    });

    return updated;
  }

  private async applyVerifiedPaymentToSubscription(
    actorUserId: string,
    subscriptionId: string,
  ) {
    const sub = await this.prisma.saasSubscription.findUnique({
      where: { id: subscriptionId },
    });
    if (!sub) return;

    const now = new Date();
    const canActivate = !sub.approvalRequired || Boolean(sub.approvedAt);

    await this.prisma.saasSubscription.update({
      where: { id: subscriptionId },
      data: {
        paymentVerifiedAt: now,
        ...(canActivate && (sub.status === 'PENDING_PAYMENT' || sub.status === 'PENDING_APPROVAL')
          ? {
              status: 'ACTIVE',
              startsAt: sub.startsAt ?? now,
              endsAt: sub.endsAt ?? addBillingCycleMonths(now, sub.billingCycle),
            }
          : {}),
      },
    });

    if (canActivate) {
      await this.prisma.company.update({
        where: { id: sub.companyId },
        data: { planId: sub.planId, status: 'ACTIVE' },
      });
    }

    await this.audit.log({
      companyId: sub.companyId,
      actorUserId,
      entityType: 'SaasSubscription',
      entityId: sub.id,
      action: canActivate ? 'ACTIVATED_AFTER_PAYMENT' : 'PAYMENT_VERIFIED_AWAITING_APPROVAL',
    });
  }

  async listSupportRequests(status?: SupportRequestStatus) {
    return this.prisma.saasSupportRequest.findMany({
      where: status ? { status } : undefined,
      include: {
        company: { select: { id: true, code: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createSupportRequest(
    actorUserId: string,
    dto: {
      companyId: string;
      subject: string;
      description: string;
      priority?: SupportPriority;
    },
  ) {
    const company = await this.prisma.company.findUnique({ where: { id: dto.companyId } });
    if (!company) throw new NotFoundException('Company not found');

    const ticket = await this.prisma.saasSupportRequest.create({
      data: {
        companyId: dto.companyId,
        createdByUserId: actorUserId,
        subject: dto.subject.trim(),
        description: dto.description.trim(),
        priority: dto.priority ?? 'MEDIUM',
        status: 'OPEN',
      },
      include: { company: { select: { id: true, code: true, name: true } } },
    });

    await this.audit.log({
      companyId: dto.companyId,
      actorUserId,
      entityType: 'SaasSupportRequest',
      entityId: ticket.id,
      action: 'SUPPORT_REQUEST_CREATED',
      afterData: { subject: ticket.subject, priority: ticket.priority },
    });

    return ticket;
  }

  async updateSupportRequest(
    actorUserId: string,
    id: string,
    dto: {
      status?: SupportRequestStatus;
      priority?: SupportPriority;
      adminNotes?: string;
    },
  ) {
    const existing = await this.prisma.saasSupportRequest.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Support request not found');

    const resolvedAt =
      dto.status === 'RESOLVED' || dto.status === 'CLOSED'
        ? existing.resolvedAt ?? new Date()
        : dto.status === 'OPEN' || dto.status === 'IN_PROGRESS'
          ? null
          : existing.resolvedAt;

    const updated = await this.prisma.saasSupportRequest.update({
      where: { id },
      data: {
        ...(dto.status !== undefined ? { status: dto.status, resolvedAt } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.adminNotes !== undefined ? { adminNotes: dto.adminNotes.trim() || null } : {}),
      },
      include: { company: { select: { id: true, code: true, name: true } } },
    });

    await this.audit.log({
      companyId: existing.companyId,
      actorUserId,
      entityType: 'SaasSupportRequest',
      entityId: id,
      action: 'SUPPORT_REQUEST_UPDATED',
      beforeData: { status: existing.status, priority: existing.priority },
      afterData: { status: updated.status, priority: updated.priority },
    });

    return updated;
  }

  async listCompanies(status?: CompanyStatus, search?: string) {
    const q = search?.trim();
    return this.prisma.company.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { code: { contains: q, mode: 'insensitive' } },
                { gstin: { contains: q, mode: 'insensitive' } },
                { city: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        plan: true,
        users: {
          take: 1,
          orderBy: { createdAt: 'asc' },
          select: { id: true, fullName: true, email: true, phone: true },
        },
        saasSubscriptions: {
          include: { plan: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        _count: { select: { users: true, projects: true, sites: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async approveCompany(
    actorUserId: string,
    companyId: string,
    dto: {
      planId?: string;
      billingCycle?: BillingCycle;
      activateTrial?: boolean;
      trialDays?: number;
    } = {},
  ) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      include: {
        plan: true,
        saasSubscriptions: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!company) throw new NotFoundException('Company not found');

    const now = new Date();
    const targetPlanId = dto.planId || company.planId;
    const plan = targetPlanId
      ? await this.prisma.saasPlan.findUnique({ where: { id: targetPlanId } })
      : await this.prisma.saasPlan.findFirst({ where: { isActive: true }, orderBy: { monthlyPrice: 'asc' } });

    const trialDays = dto.trialDays ?? plan?.trialDays ?? 14;
    const latestSub = company.saasSubscriptions[0];
    const activateTrial = Boolean(dto.activateTrial);
    const nextCompanyStatus: CompanyStatus = activateTrial
      ? 'TRIAL'
      : plan && !plan.requiresPayment
        ? 'ACTIVE'
        : 'ACTIVE';

    const updatedCompany = await this.prisma.$transaction(async (tx) => {
      const comp = await tx.company.update({
        where: { id: companyId },
        data: {
          status: nextCompanyStatus,
          approvedAt: now,
          approvedByUserId: actorUserId,
          rejectionReason: null,
          ...(plan ? { planId: plan.id } : {}),
        },
        include: { plan: true },
      });

      if (latestSub) {
        const canActivateSub = activateTrial || !latestSub.paymentRequired || Boolean(latestSub.paymentVerifiedAt);
        await tx.saasSubscription.update({
          where: { id: latestSub.id },
          data: {
            approvedAt: now,
            approvedByUserId: actorUserId,
            ...(plan ? { planId: plan.id } : {}),
            ...(dto.billingCycle ? { billingCycle: dto.billingCycle } : {}),
            status: canActivateSub ? 'ACTIVE' : 'PENDING_PAYMENT',
            ...(activateTrial
              ? {
                  trialDays,
                  trialEndsAt: new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000),
                  startsAt: now,
                  endsAt: new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000),
                }
              : canActivateSub
                ? {
                    startsAt: now,
                    endsAt: addBillingCycleMonths(now, dto.billingCycle ?? latestSub.billingCycle),
                  }
                : {}),
          },
        });
      } else if (plan) {
        const canActivateSub = activateTrial || !plan.requiresPayment;
        await tx.saasSubscription.create({
          data: {
            companyId,
            planId: plan.id,
            billingCycle: dto.billingCycle ?? 'MONTHLY',
            status: canActivateSub ? 'ACTIVE' : 'PENDING_PAYMENT',
            trialDays,
            trialEndsAt: activateTrial
              ? new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000)
              : null,
            storageLimitMb: plan.storageLimitMb,
            approvalRequired: plan.requiresApproval,
            paymentRequired: plan.requiresPayment,
            approvedAt: now,
            approvedByUserId: actorUserId,
            startsAt: canActivateSub ? now : null,
            endsAt: activateTrial
              ? new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000)
              : canActivateSub
                ? addBillingCycleMonths(now, dto.billingCycle ?? 'MONTHLY')
                : null,
          },
        });
      }

      await tx.saasNotification.create({
        data: {
          companyId,
          audience: 'COMPANY_ADMIN',
          type: 'REGISTRATION_APPROVED',
          title: 'Company Registration Approved',
          message: activateTrial
            ? `Your workspace ${company.name} is approved for a ${trialDays}-day trial.`
            : `Your workspace ${company.name} has been approved by the SaaS administrator.`,
        },
      });

      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'Company',
          entityId: companyId,
          action: 'COMPANY_APPROVED',
          beforeData: { status: company.status },
          afterData: { status: comp.status, activateTrial },
        },
        tx,
      );

      return comp;
    });

    return updatedCompany;
  }

  async rejectCompany(actorUserId: string, companyId: string, reason: string) {
    const cleanReason = reason?.trim();
    if (!cleanReason) {
      throw new BadRequestException('Rejection reason is required.');
    }
    const existing = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!existing) throw new NotFoundException('Company not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      const comp = await tx.company.update({
        where: { id: companyId },
        data: {
          status: 'REJECTED',
          rejectionReason: cleanReason,
        },
      });
      await tx.saasSubscription.updateMany({
        where: { companyId, status: { in: ['PENDING_APPROVAL', 'PENDING_PAYMENT'] } },
        data: { status: 'CANCELLED', notes: `Rejected: ${cleanReason}` },
      });
      await tx.saasNotification.create({
        data: {
          companyId,
          audience: 'COMPANY_ADMIN',
          type: 'REGISTRATION_REJECTED',
          title: 'Registration Not Approved',
          message: `Registration for ${existing.name} was rejected: ${cleanReason}`,
        },
      });
      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'Company',
          entityId: companyId,
          action: 'COMPANY_REJECTED',
          beforeData: { status: existing.status },
          afterData: { status: 'REJECTED', reason: cleanReason },
        },
        tx,
      );
      return comp;
    });

    return updated;
  }

  async suspendCompany(actorUserId: string, companyId: string, reason: string) {
    const cleanReason = reason?.trim();
    if (!cleanReason) {
      throw new BadRequestException('Suspension reason is required.');
    }
    const existing = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!existing) throw new NotFoundException('Company not found');

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const comp = await tx.company.update({
        where: { id: companyId },
        data: {
          status: 'SUSPENDED',
          suspensionReason: cleanReason,
          suspendedAt: now,
          suspendedByUserId: actorUserId,
        },
      });
      await tx.user.updateMany({
        where: { companyId, isSuperAdmin: false },
        data: { tokenVersion: { increment: 1 } },
      });
      await tx.saasSubscription.updateMany({
        where: { companyId, status: 'ACTIVE' },
        data: { status: 'SUSPENDED', notes: `Suspended: ${cleanReason}` },
      });
      await tx.saasNotification.create({
        data: {
          companyId,
          audience: 'COMPANY_ADMIN',
          type: 'ACCOUNT_SUSPENDED',
          title: 'Company Account Suspended',
          message: `${existing.name} has been suspended: ${cleanReason}`,
        },
      });
      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'Company',
          entityId: companyId,
          action: 'COMPANY_SUSPENDED',
          beforeData: { status: existing.status },
          afterData: { status: 'SUSPENDED', reason: cleanReason },
        },
        tx,
      );
      return comp;
    });

    return updated;
  }

  async reactivateCompany(actorUserId: string, companyId: string) {
    const existing = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!existing) throw new NotFoundException('Company not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      const comp = await tx.company.update({
        where: { id: companyId },
        data: {
          status: 'ACTIVE',
          suspensionReason: null,
          suspendedAt: null,
          suspendedByUserId: null,
        },
      });
      await tx.saasNotification.create({
        data: {
          companyId,
          audience: 'COMPANY_ADMIN',
          type: 'ACCOUNT_REACTIVATED',
          title: 'Company Account Reactivated',
          message: `${existing.name} workspace access has been restored.`,
        },
      });
      await this.audit.log(
        {
          companyId,
          actorUserId,
          entityType: 'Company',
          entityId: companyId,
          action: 'COMPANY_REACTIVATED',
          beforeData: { status: existing.status },
          afterData: { status: 'ACTIVE' },
        },
        tx,
      );
      return comp;
    });

    return updated;
  }

  async duplicatePlan(actorUserId: string, planId: string) {
    const existing = await this.prisma.saasPlan.findUnique({ where: { id: planId } });
    if (!existing) throw new NotFoundException('Plan not found');

    const copyCode = `${existing.code}_COPY_${Date.now().toString().slice(-4)}`;
    const copy = await this.prisma.saasPlan.create({
      data: {
        code: copyCode,
        name: `${existing.name} (Copy)`,
        description: existing.description,
        monthlyPrice: existing.monthlyPrice,
        quarterlyPrice: existing.quarterlyPrice,
        halfYearlyPrice: existing.halfYearlyPrice,
        annualPrice: existing.annualPrice,
        trialDays: existing.trialDays,
        storageLimitMb: existing.storageLimitMb,
        maxFileSizeMb: existing.maxFileSizeMb,
        maxUsers: existing.maxUsers,
        maxProjects: existing.maxProjects,
        features: existing.features as Prisma.InputJsonValue,
        apiAccess: existing.apiAccess,
        supportLevel: existing.supportLevel,
        gracePeriodDays: existing.gracePeriodDays,
        requiresApproval: existing.requiresApproval,
        requiresPayment: existing.requiresPayment,
        isActive: false,
      },
    });
    await this.audit.log({
      actorUserId,
      entityType: 'SaasPlan',
      entityId: copy.id,
      action: 'PLAN_DUPLICATED',
      afterData: { sourcePlanId: planId, code: copy.code },
    });
    return copy;
  }

  async archivePlan(actorUserId: string, planId: string) {
    const existing = await this.prisma.saasPlan.findUnique({ where: { id: planId } });
    if (!existing) throw new NotFoundException('Plan not found');
    const updated = await this.prisma.saasPlan.update({
      where: { id: planId },
      data: { isActive: !existing.isActive },
    });
    await this.audit.log({
      actorUserId,
      entityType: 'SaasPlan',
      entityId: planId,
      action: updated.isActive ? 'PLAN_RESTORED' : 'PLAN_ARCHIVED',
    });
    return updated;
  }

  async verifyPayment(actorUserId: string, paymentId: string, notes?: string) {
    return this.updatePaymentStatus(actorUserId, paymentId, 'VERIFIED', notes);
  }

  async rejectPayment(actorUserId: string, paymentId: string, reason: string) {
    const cleanReason = reason?.trim();
    if (!cleanReason) {
      throw new BadRequestException('Rejection reason is required.');
    }
    const existing = await this.prisma.saasPaymentRecord.findUnique({
      where: { id: paymentId },
    });
    if (!existing) throw new NotFoundException('Payment record not found');

    const updated = await this.prisma.saasPaymentRecord.update({
      where: { id: paymentId },
      data: {
        status: 'REJECTED',
        rejectionReason: cleanReason,
        notes: cleanReason,
      },
    });

    await this.prisma.saasNotification.create({
      data: {
        companyId: existing.companyId,
        audience: 'COMPANY_ADMIN',
        type: 'PAYMENT_REJECTED',
        title: 'Payment Proof Rejected',
        message: `Your payment reference ${existing.referenceNo || existing.id} was rejected: ${cleanReason}`,
      },
    });

    await this.audit.log({
      companyId: existing.companyId,
      actorUserId,
      entityType: 'SaasPaymentRecord',
      entityId: paymentId,
      action: 'PAYMENT_REJECTED',
      beforeData: { status: existing.status },
      afterData: { status: 'REJECTED', reason: cleanReason },
    });

    return updated;
  }

  async expireDueSubscriptions(actorUserId: string) {
    const now = new Date();
    const activeSubs = await this.prisma.saasSubscription.findMany({
      where: {
        status: 'ACTIVE',
        endsAt: { not: null },
      },
      include: { company: true, plan: true },
    });

    let expiredCount = 0;
    let expiringNotices = 0;

    for (const sub of activeSubs) {
      if (!sub.endsAt) continue;
      const msLeft = sub.endsAt.getTime() - now.getTime();
      const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));

      if (msLeft <= 0) {
        await this.prisma.saasSubscription.update({
          where: { id: sub.id },
          data: { status: 'EXPIRED' },
        });
        await this.prisma.saasNotification.create({
          data: {
            companyId: sub.companyId,
            audience: 'COMPANY_ADMIN',
            type: 'SUBSCRIPTION_EXPIRED',
            title: 'Subscription Expired',
            message: `Your ${sub.plan.name} subscription expired on ${sub.endsAt.toLocaleDateString()}. Please renew to continue full access.`,
          },
        });
        await this.audit.log({
          companyId: sub.companyId,
          actorUserId,
          entityType: 'SaasSubscription',
          entityId: sub.id,
          action: 'SUBSCRIPTION_EXPIRED',
        });
        expiredCount++;
      } else if (daysLeft === 7 || daysLeft === 3 || daysLeft === 1) {
        await this.prisma.saasNotification.create({
          data: {
            companyId: sub.companyId,
            audience: 'COMPANY_ADMIN',
            type: 'SUBSCRIPTION_EXPIRING',
            title: `Subscription Expiring in ${daysLeft} Day(s)`,
            message: `Your ${sub.plan.name} subscription expires on ${sub.endsAt.toLocaleDateString()}.`,
          },
        });
        expiringNotices++;
      }
    }

    return { checked: activeSubs.length, expiredCount, expiringNotices };
  }

  async listNotifications(audience = 'SAAS_ADMIN', companyId?: string) {
    return this.prisma.saasNotification.findMany({
      where: {
        audience,
        ...(companyId ? { companyId } : {}),
      },
      include: { company: { select: { id: true, code: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async markNotificationRead(id: string) {
    return this.prisma.saasNotification.update({
      where: { id },
      data: { isRead: true },
    });
  }

  async listAuditLogs(companyId?: string, limit = 100) {
    const take = Math.min(Math.max(Number(limit) || 100, 1), 300);
    return this.prisma.auditLog.findMany({
      where: companyId ? { companyId } : undefined,
      include: {
        company: { select: { id: true, code: true, name: true } },
        actorUser: { select: { id: true, email: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take,
    });
  }
}
