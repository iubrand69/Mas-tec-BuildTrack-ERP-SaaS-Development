import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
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
export class AppModule {}
