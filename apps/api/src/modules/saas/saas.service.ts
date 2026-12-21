import { Injectable, NotFoundException } from '@nestjs/common';
import { CompanyStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';

@Injectable()
export class SaasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getPlatformOverview() {
    const [companies, plans, totalUsers, totalProjects] = await Promise.all([
      this.prisma.company.findMany({
        include: {
          plan: true,
          _count: { select: { users: true, projects: true, sites: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.saasPlan.findMany({ orderBy: { monthlyPrice: 'asc' } }),
      this.prisma.user.count({ where: { isSuperAdmin: false } }),
      this.prisma.project.count(),
    ]);

    return {
      metrics: {
        totalCompanies: companies.length,
        activeCompanies: companies.filter((c) => c.status === 'ACTIVE').length,
        suspendedCompanies: companies.filter((c) => c.status === 'SUSPENDED').length,
        totalUsers,
        totalProjects,
      },
      plans,
      companies,
    };
  }

  async listPlans() {
    return this.prisma.saasPlan.findMany({ orderBy: { monthlyPrice: 'asc' } });
  }

  async createPlan(
    actorUserId: string,
    dto: {
      code: string;
      name: string;
      monthlyPrice: number;
      maxUsers: number;
      maxProjects: number;
    },
  ) {
    const plan = await this.prisma.saasPlan.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        name: dto.name.trim(),
        monthlyPrice: dto.monthlyPrice,
        maxUsers: dto.maxUsers,
        maxProjects: dto.maxProjects,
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
}
