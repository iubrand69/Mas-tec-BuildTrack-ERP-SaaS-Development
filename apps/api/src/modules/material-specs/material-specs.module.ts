import { Module } from '@nestjs/common';
import { MaterialSpecsController } from './material-specs.controller';
import { MaterialSpecsService } from './material-specs.service';
import { MaterialSpecsPdfService } from './material-specs-pdf.service';

@Module({
  controllers: [MaterialSpecsController],
  providers: [MaterialSpecsService, MaterialSpecsPdfService],
  exports: [MaterialSpecsService],
})
export class MaterialSpecsModule {}
