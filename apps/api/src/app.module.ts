import { Logger, Module, OnModuleInit } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaModule } from './prisma/prisma.module';
import { PrismaService } from './prisma/prisma.service';
import { AuditModule } from './common/audit/audit.module';
import { QueueModule } from './common/queue/queue.module';
import { StorageModule } from './common/storage/storage.module';
import { MailModule } from './common/mail/mail.module';
import { AccountingModule } from './modules/accounting/accounting.module';
import { AuthModule } from './modules/auth/auth.module';
import { SaasModule } from './modules/saas/saas.module';
import { CompanyModule } from './modules/company/company.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { LabourModule } from './modules/labour/labour.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ProcurementModule } from './modules/procurement/procurement.module';
import { CustomersModule } from './modules/customers/customers.module';
import { RenovationModule } from './modules/renovation/renovation.module';
import { ServicesModule } from './modules/services/services.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { QuotationsModule } from './modules/quotations/quotations.module';
import { SiteFinancialsModule } from './modules/site-financials/site-financials.module';
import { SiteMaterialsModule } from './modules/site-materials/site-materials.module';
import { CalculatorModule } from './modules/calculator/calculator.module';
import { MaterialSpecsModule } from './modules/material-specs/material-specs.module';
import { InteriorModule } from './modules/interior/interior.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [
    PrismaModule,
    AuditModule,
    QueueModule,
    StorageModule,
    MailModule,
    AccountingModule,
    AuthModule,
    SaasModule,
    CompanyModule,
    ProjectsModule,
    LabourModule,
    InventoryModule,
    ProcurementModule,
    CustomersModule,
    RenovationModule,
    ServicesModule,
    DocumentsModule,
    QuotationsModule,
    SiteFinancialsModule,
    SiteMaterialsModule,
    CalculatorModule,
    MaterialSpecsModule,
    InteriorModule,
    HealthModule,
  ],
})
export class AppModule implements OnModuleInit {
  private readonly logger = new Logger(AppModule.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.SUPER_ADMIN_PASSWORD?.trim();
    if (!email || !password) return;

    try {
      const passwordHash = await bcrypt.hash(password, 10);
      await this.prisma.user.upsert({
        where: { email },
        update: {
          passwordHash,
          isSuperAdmin: true,
          isActive: true,
          mustChangePassword: false,
        },
        create: {
          email,
          fullName: 'BuildTrack Platform Admin',
          passwordHash,
          isSuperAdmin: true,
          isActive: true,
        },
      });
      this.logger.log(`Synced Super Admin account from environment (${email})`);
    } catch (err) {
      this.logger.warn(
        `Skipped Super Admin environment sync: ${err instanceof Error ? err.message : 'unknown error'}`,
      );
    }
  }
}
