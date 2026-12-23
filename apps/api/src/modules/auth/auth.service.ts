import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { SYSTEM_ROLE_DEFAULTS, normalizeThemePreference } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { AuditService } from '../../common/audit/audit.service';
import { MailService } from '../../common/mail/mail.service';
import { RateLimitService } from '../../common/rate-limit/rate-limit.service';
import { validateStrongPassword } from './password-policy';

export interface RegisterCompanyDto {
  companyName: string;
  companyCode: string;
  legalName?: string;
  gstin?: string;
  pan?: string;
  stateCode?: string;
  city?: string;
  address?: string;
  adminFullName: string;
  adminEmail: string;
  adminPassword: string;
  adminPhone?: string;
  planCode?: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly accounting: AccountingService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    private readonly rateLimit: RateLimitService,
  ) {}

  async registerCompany(dto: RegisterCompanyDto) {
    const cleanEmail = dto.adminEmail.trim().toLowerCase();
    const cleanCode = dto.companyCode.trim().toUpperCase();

    try {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: cleanEmail },
    });
    if (existingUser) {
      throw new ConflictException('An account with this email already exists');
    }

    const existingCompany = await this.prisma.company.findUnique({
      where: { code: cleanCode },
    });
    if (existingCompany) {
      throw new ConflictException('Company code is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.adminPassword, 10);

    const result = await this.prisma.$transaction(async (tx) => {
      const plan = dto.planCode
        ? await tx.saasPlan.findUnique({ where: { code: dto.planCode } })
        : await tx.saasPlan.findFirst({ where: { isActive: true }, orderBy: { monthlyPrice: 'asc' } });

      const company = await tx.company.create({
        data: {
          code: cleanCode,
          name: dto.companyName.trim(),
          legalName: dto.legalName?.trim() || dto.companyName.trim(),
          gstin: dto.gstin?.trim().toUpperCase() || null,
          pan: dto.pan?.trim().toUpperCase() || null,
          stateCode: dto.stateCode?.trim() || '27',
          city: dto.city?.trim() || null,
          address: dto.address?.trim() || null,
          logoUrl: '/mastec-logo.png',
          currency: 'INR',
          financialYearStartMonth: 4,
          status: 'PENDING_APPROVAL',
          planId: plan?.id ?? null,
        },
      });

      const createdRoles: Record<string, string> = {};
      for (const [roleName, permissions] of Object.entries(SYSTEM_ROLE_DEFAULTS)) {
        const role = await tx.role.create({
          data: {
            companyId: company.id,
            name: roleName,
            description: `System default ${roleName.replace(/_/g, ' ')} role`,
            permissions,
            isSystem: true,
          },
        });
        createdRoles[roleName] = role.id;
      }

      const adminUser = await tx.user.create({
        data: {
          companyId: company.id,
          roleId: createdRoles['COMPANY_ADMIN'],
          email: cleanEmail,
          fullName: dto.adminFullName.trim(),
          phone: dto.adminPhone?.trim() || null,
          passwordHash,
          isSuperAdmin: false,
          isActive: true,
        },
        include: { role: true },
      });

      // Auto-provision default Central Warehouse for the company
      await tx.warehouse.create({
        data: {
          companyId: company.id,
          code: 'CW-MAIN',
          name: 'Central Warehouse',
          type: 'CENTRAL',
          address: dto.address?.trim() || dto.city?.trim() || 'Main Yard',
        },
      });

      await this.accounting.seedDefaultAccounts(company.id, tx);

      // Provision standard handyman service categories & catalog defaults
      const defaultCatalog = [
        { code: 'PLM-GEN', name: 'Plumbing Repair & Leak Fix', category: 'PLUMBING', baseFee: 500 },
        { code: 'ELC-GEN', name: 'Electrical Wiring & MCB Service', category: 'ELECTRICAL', baseFee: 600 },
        { code: 'CAR-GEN', name: 'Carpentry & Door/Lock Fitting', category: 'CARPENTRY', baseFee: 700 },
        { code: 'HVC-GEN', name: 'AC / HVAC Servicing & Gas Check', category: 'HVAC', baseFee: 800 },
        { code: 'PNT-GEN', name: 'Painting & Waterproofing Patch', category: 'PAINTING', baseFee: 1200 },
        { code: 'APP-GEN', name: 'Appliance & RO/Geyser Repair', category: 'APPLIANCE', baseFee: 550 },
        { code: 'CIV-GEN', name: 'Civil & Masonry Repair', category: 'CIVIL', baseFee: 1000 },
        { code: 'GEN-INSP', name: 'General Handyman Inspection', category: 'GENERAL_HANDYMAN', baseFee: 350 },
      ];
      for (const item of defaultCatalog) {
        await tx.serviceCatalogItem.create({
          data: {
            companyId: company.id,
            code: item.code,
            name: item.name,
            category: item.category,
            baseFee: item.baseFee,
            gstRate: 18,
          },
        });
      }

      await this.audit.log(
        {
          companyId: company.id,
          actorUserId: adminUser.id,
          entityType: 'Company',
          entityId: company.id,
          action: 'REGISTERED',
          afterData: { code: company.code, name: company.name, adminEmail: adminUser.email, status: 'PENDING_APPROVAL' },
        },
        tx,
      );

      if (plan) {
        await tx.saasSubscription.create({
          data: {
            companyId: company.id,
            planId: plan.id,
            billingCycle: 'MONTHLY',
            status: 'PENDING_APPROVAL',
            trialDays: plan.trialDays,
            storageLimitMb: plan.storageLimitMb,
            approvalRequired: true,
            paymentRequired: plan.requiresPayment,
          },
        });
      }

      await tx.saasNotification.create({
        data: {
          companyId: company.id,
          audience: 'SAAS_ADMIN',
          type: 'COMPANY_REGISTERED',
          title: `New Company Registration: ${company.name} (${company.code})`,
          message: `${adminUser.fullName} (${adminUser.email}) registered ${company.name}. Awaiting SaaS administrator approval.`,
        },
      });

      return { company, adminUser };
    });

    return {
      pendingApproval: true,
      message:
        'Your company registration has been submitted successfully. Your account is awaiting SaaS administrator approval.',
      company: {
        id: result.company.id,
        code: result.company.code,
        name: result.company.name,
        status: result.company.status,
      },
    };
    } catch (err: any) {
      if (err instanceof HttpException) {
        throw err;
      }
      console.error('[AuthService.registerCompany] Failed:', err?.code || '', err?.message || err);
      if (err?.code === 'P2021' || err?.code === 'P2022') {
        throw new ServiceUnavailableException(
          'Database schema is not initialized yet. Check prisma migrate deploy.',
        );
      }
      throw new InternalServerErrorException(
        err?.code ? `Registration failed (${err.code})` : 'Registration failed',
      );
    }
  }

  async login(dto: LoginDto) {
    if (!dto.email || !dto.password) {
      throw new BadRequestException('Email and password are required');
    }
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      include: {
        role: true,
        company: true,
      },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.company && !user.isSuperAdmin) {
      if (user.company.status === 'PENDING_APPROVAL') {
        throw new UnauthorizedException(
          'Your company registration is awaiting SaaS administrator approval.',
        );
      }
      if (user.company.status === 'REJECTED') {
        throw new UnauthorizedException(
          'Your company registration was not approved. Contact platform support.',
        );
      }
      if (user.company.status === 'SUSPENDED') {
        throw new UnauthorizedException(
          'Company account is suspended. Contact platform support.',
        );
      }
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const accessToken = this.signToken(user);
    return {
      accessToken,
      user: this.serializeUser(user, user.company),
    };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { role: true, company: { include: { plan: true } } },
    });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return this.serializeUser(user, user.company);
  }

  async updatePreferences(userId: string, dto: { themePreference: string }) {
    const normalized = normalizeThemePreference(dto.themePreference);
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { themePreference: normalized },
      select: { id: true, themePreference: true },
    });
    return {
      userId: updated.id,
      themePreference: normalizeThemePreference(updated.themePreference),
    };
  }

  getSmtpStatus() {
    return { configured: this.mail.isSmtpConfigured() };
  }

  async forgotPassword(email: string, clientIp = 'unknown') {
    const cleanEmail = (email || '').trim().toLowerCase();
    this.rateLimit.consume(`forgot:${clientIp}:${cleanEmail}`, 5, 15 * 60 * 1000);

    const genericResponse = {
      ok: true,
      smtpConfigured: this.mail.isSmtpConfigured(),
      message:
        'If an account with that email exists, a password reset link has been sent.',
    };

    if (!cleanEmail) {
      return genericResponse;
    }

    const user = await this.prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, email: true, fullName: true, isActive: true, companyId: true },
    });

    if (!user || !user.isActive) {
      return genericResponse;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });
      if (user.companyId) {
        await this.audit.log(
          {
            companyId: user.companyId,
            actorUserId: user.id,
            entityType: 'User',
            entityId: user.id,
            action: 'PASSWORD_RESET_REQUESTED',
            afterData: { email: user.email },
          },
          tx,
        );
      }
    });

    const resetUrl = `${this.mail.getAppBaseUrl()}/reset-password?token=${rawToken}`;
    await this.mail.sendPasswordResetEmail({
      to: user.email,
      fullName: user.fullName,
      resetUrl,
    });

    return genericResponse;
  }

  async resetPassword(dto: {
    token: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    const rawToken = (dto.token || '').trim();
    if (!rawToken) {
      throw new BadRequestException('Reset token is required.');
    }
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('New password and confirmation do not match.');
    }
    validateStrongPassword(dto.newPassword);

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!record || record.usedAt || record.expiresAt <= new Date() || !record.user.isActive) {
      throw new BadRequestException('Reset link is invalid or has expired.');
    }

    const sameAsCurrent = await bcrypt.compare(dto.newPassword, record.user.passwordHash);
    if (sameAsCurrent) {
      throw new BadRequestException('New password must be different from your current password.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: now },
      });
      await tx.user.update({
        where: { id: record.userId },
        data: {
          passwordHash,
          mustChangePassword: false,
          passwordUpdatedAt: now,
          tokenVersion: { increment: 1 },
        },
      });
      if (record.user.companyId) {
        await this.audit.log(
          {
            companyId: record.user.companyId,
            actorUserId: record.userId,
            entityType: 'User',
            entityId: record.userId,
            action: 'PASSWORD_RESET_COMPLETED',
          },
          tx,
        );
      }
    });

    return { ok: true, message: 'Password has been reset. You can now sign in.' };
  }

  async changePassword(
    userId: string,
    dto: {
      currentPassword: string;
      newPassword: string;
      confirmPassword: string;
    },
  ) {
    if (!dto.currentPassword) {
      throw new BadRequestException('Current password is required.');
    }
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('New password and confirmation do not match.');
    }
    validateStrongPassword(dto.newPassword);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { role: true, company: true },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account is inactive or missing.');
    }

    const currentMatches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!currentMatches) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    const sameAsCurrent = await bcrypt.compare(dto.newPassword, user.passwordHash);
    if (sameAsCurrent) {
      throw new BadRequestException('New password cannot be the same as your current password.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      });
      const u = await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          mustChangePassword: false,
          passwordUpdatedAt: now,
          tokenVersion: { increment: 1 },
        },
        include: { role: true, company: true },
      });
      if (user.companyId) {
        await this.audit.log(
          {
            companyId: user.companyId,
            actorUserId: user.id,
            entityType: 'User',
            entityId: user.id,
            action: 'PASSWORD_CHANGED',
          },
          tx,
        );
      }
      return u;
    });

    const accessToken = this.signToken(updated);
    return {
      ok: true,
      message: 'Password updated successfully. Other sessions have been signed out.',
      accessToken,
      user: this.serializeUser(updated, updated.company),
    };
  }

  private signToken(user: {
    id: string;
    email: string;
    companyId: string | null;
    isSuperAdmin: boolean;
    tokenVersion?: number;
  }): string {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      companyId: user.companyId,
      isSuperAdmin: user.isSuperAdmin,
      tokenVersion: user.tokenVersion ?? 1,
    });
  }

  private serializeUser(user: any, company: any) {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      isSuperAdmin: user.isSuperAdmin,
      mustChangePassword: Boolean(user.mustChangePassword),
      themePreference: normalizeThemePreference(user.themePreference),
      companyId: user.companyId,
      company: company
        ? {
            id: company.id,
            code: company.code,
            name: company.name,
            gstin: company.gstin,
            stateCode: company.stateCode,
            currency: company.currency,
            logoUrl: company.logoUrl || '/mastec-logo.png',
            status: company.status,
          }
        : null,
      role: user.role
        ? {
            id: user.role.id,
            name: user.role.name,
            permissions: user.role.permissions,
          }
        : null,
    };
  }

  async submitDemoRequest(
    dto: {
      name: string;
      email?: string;
      mobile: string;
      companyName: string;
      city: string;
      demoFor: string;
      message: string;
    },
    clientIp = 'unknown',
  ) {
    this.rateLimit.consume(`demo:${clientIp}`, 10, 15 * 60 * 1000);
    await this.prisma.saasNotification.create({
      data: {
        audience: 'SAAS_ADMIN',
        type: 'DEMO_REQUEST',
        title: `Demo Request: ${dto.companyName.trim()} (${dto.demoFor.trim()})`,
        message: `${dto.name.trim()} | Mobile: ${dto.mobile.trim()} | Email: ${dto.email?.trim() || '—'} | City: ${dto.city.trim()} | Notes: ${dto.message.trim()}`,
      },
    });
    const cleanEmail = dto.email?.trim();
    if (cleanEmail) {
      await this.mail.sendDemoRequestConfirmationEmail({
        to: cleanEmail,
        name: dto.name.trim(),
        companyName: dto.companyName.trim(),
        demoFor: dto.demoFor.trim(),
      });
    }
    return {
      ok: true,
      message: 'Thank you! Your free demo request has been received. Our team will contact you shortly.',
    };
  }
}
