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
}
