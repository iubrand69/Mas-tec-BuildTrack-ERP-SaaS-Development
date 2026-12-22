import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { SYSTEM_ROLE_DEFAULTS } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import {
  generateTemporaryPassword,
  validateStrongPassword,
} from '../auth/password-policy';

@Injectable()
export class CompanyService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async onModuleInit() {
    const systemRoles = await this.prisma.role.findMany({
      where: { isSystem: true },
      select: { id: true, name: true, permissions: true },
    });
    for (const role of systemRoles) {
      const defaults = SYSTEM_ROLE_DEFAULTS[role.name];
      if (!defaults) continue;
      const current = Array.isArray(role.permissions) ? (role.permissions as string[]) : [];
      const currentSet = new Set(current);
      const missing = defaults.filter((p) => !currentSet.has(p));
      if (missing.length > 0) {
        await this.prisma.role.update({
          where: { id: role.id },
          data: { permissions: [...current, ...missing] },
        });
      }
    }
  }

  async getSettings(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      include: { plan: true },
    });
    if (!company) {
      throw new NotFoundException('Company not found');
    }
    return company;
  }

  async updateSettings(
    companyId: string,
    actorUserId: string,
    dto: {
      name?: string;
      legalName?: string;
      gstin?: string;
      pan?: string;
      stateCode?: string;
      address?: string;
      city?: string;
      phone?: string;
      email?: string;
      logoUrl?: string;
      bankName?: string;
      bankAccountNo?: string;
      bankIfsc?: string;
      upiId?: string;
      invoicePrefix?: string;
      quotationPrefix?: string;
      defaultGstRate?: number;
      defaultQuotationTerms?: string;
      financialYearStartMonth?: number;
    },
  ) {
    const before = await this.getSettings(companyId);
    const updated = await this.prisma.company.update({
      where: { id: companyId },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.legalName !== undefined ? { legalName: dto.legalName?.trim() || null } : {}),
        ...(dto.gstin !== undefined ? { gstin: dto.gstin?.trim().toUpperCase() || null } : {}),
        ...(dto.pan !== undefined ? { pan: dto.pan?.trim().toUpperCase() || null } : {}),
        ...(dto.stateCode ? { stateCode: dto.stateCode.trim() } : {}),
        ...(dto.address !== undefined ? { address: dto.address?.trim() || null } : {}),
        ...(dto.city !== undefined ? { city: dto.city?.trim() || null } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
        ...(dto.email !== undefined ? { email: dto.email?.trim() || null } : {}),
        ...(dto.logoUrl !== undefined ? { logoUrl: dto.logoUrl?.trim() || null } : {}),
        ...(dto.bankName !== undefined ? { bankName: dto.bankName?.trim() || null } : {}),
        ...(dto.bankAccountNo !== undefined ? { bankAccountNo: dto.bankAccountNo?.trim() || null } : {}),
        ...(dto.bankIfsc !== undefined ? { bankIfsc: dto.bankIfsc?.trim().toUpperCase() || null } : {}),
        ...(dto.upiId !== undefined ? { upiId: dto.upiId?.trim() || null } : {}),
        ...(dto.invoicePrefix ? { invoicePrefix: dto.invoicePrefix.trim().toUpperCase() } : {}),
        ...(dto.quotationPrefix
          ? { quotationPrefix: dto.quotationPrefix.trim().toUpperCase() }
          : {}),
        ...(dto.defaultGstRate !== undefined ? { defaultGstRate: dto.defaultGstRate } : {}),
        ...(dto.defaultQuotationTerms !== undefined
          ? { defaultQuotationTerms: dto.defaultQuotationTerms?.trim() || null }
          : {}),
        ...(dto.financialYearStartMonth !== undefined
          ? { financialYearStartMonth: dto.financialYearStartMonth }
          : {}),
      },
      include: { plan: true },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Company',
      entityId: companyId,
      action: 'SETTINGS_UPDATED',
      beforeData: before,
      afterData: updated,
    });
    return updated;
  }

  async listUsers(companyId: string) {
    return this.prisma.user.findMany({
      where: { companyId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        isActive: true,
        createdAt: true,
        role: { select: { id: true, name: true, permissions: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async createUser(
    companyId: string,
    actorUserId: string,
    dto: {
      email: string;
      fullName: string;
      phone?: string;
      password: string;
      roleId: string;
    },
  ) {
    const cleanEmail = dto.email.trim().toLowerCase();
    const exists = await this.prisma.user.findUnique({ where: { email: cleanEmail } });
    if (exists) {
      throw new ConflictException('Email is already registered');
    }

    const role = await this.prisma.role.findFirst({
      where: { id: dto.roleId, companyId },
    });
    if (!role) {
      throw new NotFoundException('Role not found in this company');
    }

    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      include: { plan: true, _count: { select: { users: true } } },
    });
    if (company?.plan && company._count.users >= company.plan.maxUsers) {
      throw new BadRequestException(
        `Plan limit reached: max ${company.plan.maxUsers} users allowed`,
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.prisma.user.create({
      data: {
        companyId,
        roleId: role.id,
        email: cleanEmail,
        fullName: dto.fullName.trim(),
        phone: dto.phone?.trim() || null,
        passwordHash,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        isActive: true,
        createdAt: true,
        role: { select: { id: true, name: true, permissions: true } },
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'User',
      entityId: created.id,
      action: 'CREATED',
      afterData: { email: created.email, fullName: created.fullName, role: role.name },
    });

    return created;
  }

  async updateUserRoleOrStatus(
    companyId: string,
    actorUserId: string,
    targetUserId: string,
    dto: { roleId?: string; isActive?: boolean },
  ) {
    const existing = await this.prisma.user.findFirst({
      where: { id: targetUserId, companyId },
    });
    if (!existing) {
      throw new NotFoundException('User not found in company');
    }
    if (dto.roleId) {
      const role = await this.prisma.role.findFirst({
        where: { id: dto.roleId, companyId },
      });
      if (!role) {
        throw new NotFoundException('Role not found in company');
      }
    }
    const updated = await this.prisma.user.update({
      where: { id: existing.id },
      data: {
        ...(dto.roleId ? { roleId: dto.roleId } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        isActive: true,
        role: { select: { id: true, name: true, permissions: true } },
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'User',
      entityId: existing.id,
      action: 'UPDATED',
      beforeData: { roleId: existing.roleId, isActive: existing.isActive },
      afterData: { roleId: updated.role?.id, isActive: updated.isActive },
    });

    return updated;
  }

  async resetTeamMemberPassword(
    companyId: string | null,
    actorUserId: string,
    actorIsSuperAdmin: boolean,
    targetUserId: string,
    dto: {
      mode: 'generate' | 'manual';
      newPassword?: string;
      requireChangeOnLogin?: boolean;
    },
  ) {
    if (targetUserId === actorUserId) {
      throw new BadRequestException(
        'Admins cannot reset their own password here. Use Change Password in Profile Settings.',
      );
    }

    const target = actorIsSuperAdmin
      ? await this.prisma.user.findUnique({ where: { id: targetUserId } })
      : await this.prisma.user.findFirst({
          where: { id: targetUserId, companyId: companyId || '__NONE__' },
        });

    if (!target) {
      throw new NotFoundException('User not found in your company');
    }

    if (target.isSuperAdmin && !actorIsSuperAdmin) {
      throw new ForbiddenException('Only a Super Admin can reset a Super Admin account');
    }

    const plainPassword =
      dto.mode === 'manual'
        ? (dto.newPassword || '')
        : generateTemporaryPassword(14);

    validateStrongPassword(plainPassword);
    const passwordHash = await bcrypt.hash(plainPassword, 10);
    const requireChange = dto.requireChangeOnLogin !== false;
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId: target.id, usedAt: null },
        data: { usedAt: now },
      });
      await tx.user.update({
        where: { id: target.id },
        data: {
          passwordHash,
          mustChangePassword: requireChange,
          passwordUpdatedAt: now,
          tokenVersion: { increment: 1 },
        },
      });
      if (target.companyId) {
        await this.audit.log(
          {
            companyId: target.companyId,
            actorUserId,
            entityType: 'User',
            entityId: target.id,
            action: 'PASSWORD_RESET_BY_ADMIN',
            afterData: {
              targetUserId: target.id,
              targetEmail: target.email,
              mode: dto.mode,
              requireChangeOnLogin: requireChange,
            },
          },
          tx,
        );
      }
    });

    return {
      ok: true,
      userId: target.id,
      email: target.email,
      requireChangeOnLogin: requireChange,
      temporaryPassword: dto.mode === 'generate' ? plainPassword : null,
      message: 'Password has been reset and active sessions were revoked.',
    };
  }

  async listRoles(companyId: string) {
    return this.prisma.role.findMany({
      where: { companyId },
      orderBy: { name: 'asc' },
    });
  }

  async createRole(
    companyId: string,
    actorUserId: string,
    dto: { name: string; description?: string; permissions: string[] },
  ) {
    const cleanName = dto.name.trim().toUpperCase().replace(/\s+/g, '_');
    const existing = await this.prisma.role.findUnique({
      where: { companyId_name: { companyId, name: cleanName } },
    });
    if (existing) {
      throw new ConflictException('Role with this name already exists');
    }
    const role = await this.prisma.role.create({
      data: {
        companyId,
        name: cleanName,
        description: dto.description?.trim() || null,
        permissions: dto.permissions,
        isSystem: false,
      },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Role',
      entityId: role.id,
      action: 'CREATED',
      afterData: role,
    });
    return role;
  }

  async updateRolePermissions(
    companyId: string,
    actorUserId: string,
    roleId: string,
    permissions: string[],
  ) {
    const existing = await this.prisma.role.findFirst({
      where: { id: roleId, companyId },
    });
    if (!existing) {
      throw new NotFoundException('Role not found');
    }
    const updated = await this.prisma.role.update({
      where: { id: existing.id },
      data: { permissions },
    });
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Role',
      entityId: roleId,
      action: 'PERMISSIONS_UPDATED',
      beforeData: { permissions: existing.permissions },
      afterData: { permissions: updated.permissions },
    });
    return updated;
  }

  async listAuditLogs(companyId: string) {
    return this.audit.listForCompany(companyId, 150);
  }

  async getSubscriptionOverview(companyId: string) {
    const [company, subscriptions, plans, payments, notifications] = await Promise.all([
      this.prisma.company.findUnique({
        where: { id: companyId },
        include: {
          plan: true,
          _count: { select: { users: true, projects: true, sites: true } },
        },
      }),
      this.prisma.saasSubscription.findMany({
        where: { companyId },
        include: { plan: true },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      this.prisma.saasPlan.findMany({
        where: { isActive: true },
        orderBy: { monthlyPrice: 'asc' },
      }),
      this.prisma.saasPaymentRecord.findMany({
        where: { companyId },
        include: {
          subscription: {
            select: { id: true, billingCycle: true, plan: { select: { name: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      this.prisma.saasNotification.findMany({
        where: { companyId, audience: 'COMPANY_ADMIN' },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);
    if (!company) throw new NotFoundException('Company not found');

    const currentSubscription = subscriptions[0] ?? null;
    const now = new Date();
    const remainingDays =
      currentSubscription?.endsAt
        ? Math.max(
            0,
            Math.ceil(
              (currentSubscription.endsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
            ),
          )
        : null;

    return {
      company,
      currentSubscription,
      remainingDays,
      subscriptions,
      availablePlans: plans,
      payments,
      notifications,
    };
  }

  async requestSubscriptionRenewalOrChange(
    companyId: string,
    actorUserId: string,
    dto: { planId: string; billingCycle: 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL'; notes?: string },
  ) {
    const [company, plan] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: companyId } }),
      this.prisma.saasPlan.findUnique({ where: { id: dto.planId } }),
    ]);
    if (!company) throw new NotFoundException('Company not found');
    if (!plan || !plan.isActive) throw new NotFoundException('Selected plan is unavailable');

    // Never grant ACTIVE automatically on tenant request
    const initialStatus = plan.requiresApproval
      ? 'PENDING_APPROVAL'
      : plan.requiresPayment
        ? 'PENDING_PAYMENT'
        : 'PENDING_APPROVAL';

    const sub = await this.prisma.saasSubscription.create({
      data: {
        companyId,
        planId: plan.id,
        billingCycle: dto.billingCycle,
        status: initialStatus,
        trialDays: 0,
        storageLimitMb: plan.storageLimitMb,
        approvalRequired: true,
        paymentRequired: plan.requiresPayment,
        notes: dto.notes?.trim() || 'Tenant subscription renewal / change request',
      },
      include: { plan: true },
    });

    await this.prisma.saasNotification.create({
      data: {
        companyId,
        audience: 'SAAS_ADMIN',
        type: 'SUBSCRIPTION_REQUESTED',
        title: `Subscription Request: ${company.name} (${company.code})`,
        message: `Requested ${plan.name} (${dto.billingCycle}). Awaiting admin approval and payment verification.`,
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'SaasSubscription',
      entityId: sub.id,
      action: 'TENANT_SUBSCRIPTION_REQUESTED',
      afterData: { planId: plan.id, billingCycle: dto.billingCycle, status: sub.status },
    });

    return sub;
  }

  async submitPaymentProof(
    companyId: string,
    actorUserId: string,
    dto: {
      subscriptionId: string;
      amount: number;
      paymentMethod: string;
      referenceNo: string;
      proofFileName?: string;
      notes?: string;
    },
  ) {
    const sub = await this.prisma.saasSubscription.findFirst({
      where: { id: dto.subscriptionId, companyId },
      include: { company: true, plan: true },
    });
    if (!sub) throw new NotFoundException('Subscription not found for your company');

    const cleanRef = dto.referenceNo?.trim();
    if (!cleanRef) throw new BadRequestException('Transaction / reference ID is required.');

    const duplicate = await this.prisma.saasPaymentRecord.findFirst({
      where: { referenceNo: cleanRef, status: { in: ['PENDING', 'VERIFIED'] } },
    });
    if (duplicate) {
      throw new ConflictException('This transaction reference has already been submitted.');
    }

    const payment = await this.prisma.saasPaymentRecord.create({
      data: {
        subscriptionId: sub.id,
        companyId,
        amount: dto.amount,
        billingCycle: sub.billingCycle,
        paymentMethod: dto.paymentMethod?.trim() || 'BANK_TRANSFER',
        referenceNo: cleanRef,
        proofFileName: dto.proofFileName?.trim() || null,
        status: 'PENDING',
        submittedByUserId: actorUserId,
        notes: dto.notes?.trim() || null,
      },
    });

    await this.prisma.saasNotification.create({
      data: {
        companyId,
        audience: 'SAAS_ADMIN',
        type: 'PAYMENT_SUBMITTED',
        title: `Payment Proof Submitted: ${sub.company.name}`,
        message: `Ref ${cleanRef} for ₹${dto.amount} (${sub.plan.name}) submitted for verification.`,
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'SaasPaymentRecord',
      entityId: payment.id,
      action: 'TENANT_PAYMENT_SUBMITTED',
      afterData: { amount: dto.amount, referenceNo: cleanRef, status: 'PENDING' },
    });

    return payment;
  }

  async listCompanySupport(companyId: string) {
    return this.prisma.saasSupportRequest.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createCompanySupport(
    companyId: string,
    actorUserId: string,
    dto: { category?: string; subject: string; description: string; priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' },
  ) {
    const ticket = await this.prisma.saasSupportRequest.create({
      data: {
        companyId,
        createdByUserId: actorUserId,
        category: dto.category?.trim() || 'BILLING',
        subject: dto.subject.trim(),
        description: dto.description.trim(),
        priority: dto.priority ?? 'MEDIUM',
        status: 'OPEN',
      },
    });

    await this.prisma.saasNotification.create({
      data: {
        companyId,
        audience: 'SAAS_ADMIN',
        type: 'SUPPORT_REQUESTED',
        title: `New Support Ticket: ${ticket.subject}`,
        message: `Priority: ${ticket.priority} • Category: ${ticket.category}`,
      },
    });

    return ticket;
  }

  async markCompanyNotificationRead(companyId: string, id: string) {
    const existing = await this.prisma.saasNotification.findFirst({
      where: { id, companyId },
    });
    if (!existing) throw new NotFoundException('Notification not found');
    return this.prisma.saasNotification.update({
      where: { id },
      data: { isRead: true },
    });
  }
}
