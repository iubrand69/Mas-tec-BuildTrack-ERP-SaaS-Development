import { Module } from '@nestjs/common';
import { InteriorController } from './interior.controller';
import { InteriorService } from './interior.service';
import { InteriorPdfService } from './interior-pdf.service';

@Module({
  controllers: [InteriorController],
  providers: [InteriorService, InteriorPdfService],
  exports: [InteriorService],
})
export class InteriorModule {}
