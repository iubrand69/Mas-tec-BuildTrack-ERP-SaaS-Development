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
import { SYSTEM_ROLE_DEFAULTS, normalizeThemePreference } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { AuditService } from '../../common/audit/audit.service';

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
          status: 'ACTIVE',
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
          afterData: { code: company.code, name: company.name, adminEmail: adminUser.email },
        },
        tx,
      );

      return { company, adminUser };
    });

    const accessToken = this.signToken(result.adminUser);
    return {
      accessToken,
      user: this.serializeUser(result.adminUser, result.company),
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
    if (user.company && user.company.status === 'SUSPENDED' && !user.isSuperAdmin) {
      throw new UnauthorizedException('Company account is suspended. Contact platform support.');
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

  private signToken(user: {
    id: string;
    email: string;
    companyId: string | null;
    isSuperAdmin: boolean;
  }): string {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      companyId: user.companyId,
      isSuperAdmin: user.isSuperAdmin,
    });
  }

  private serializeUser(user: any, company: any) {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      isSuperAdmin: user.isSuperAdmin,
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
}
