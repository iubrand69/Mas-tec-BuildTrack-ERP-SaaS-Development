import { Module } from '@nestjs/common';
import { AccountingModule } from '../accounting/accounting.module';
import { SiteFinancialsController } from './site-financials.controller';
import { SiteFinancialsService } from './site-financials.service';
import { SiteFinancialsPdfService } from './site-financials-pdf.service';

@Module({
  imports: [AccountingModule],
  controllers: [SiteFinancialsController],
  providers: [SiteFinancialsService, SiteFinancialsPdfService],
  exports: [SiteFinancialsService],
})
export class SiteFinancialsModule {}
