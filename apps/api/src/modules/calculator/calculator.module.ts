import { Module } from '@nestjs/common';
import { CalculatorController } from './calculator.controller';
import { CalculatorService } from './calculator.service';
import { CalculatorPdfService } from './calculator-pdf.service';

@Module({
  controllers: [CalculatorController],
  providers: [CalculatorService, CalculatorPdfService],
  exports: [CalculatorService],
})
export class CalculatorModule {}
