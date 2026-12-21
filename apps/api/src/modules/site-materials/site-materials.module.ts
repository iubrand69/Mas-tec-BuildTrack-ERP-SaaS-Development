import { Module } from '@nestjs/common';
import { AccountingModule } from '../accounting/accounting.module';
import { InventoryModule } from '../inventory/inventory.module';
import { SiteMaterialsController } from './site-materials.controller';
import { SiteMaterialsService } from './site-materials.service';
import { SiteMaterialsPdfService } from './site-materials-pdf.service';

@Module({
  imports: [AccountingModule, InventoryModule],
  controllers: [SiteMaterialsController],
  providers: [SiteMaterialsService, SiteMaterialsPdfService],
  exports: [SiteMaterialsService],
})
export class SiteMaterialsModule {}
