import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CalculatorType, Permission } from '@buildtrack/shared';
import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { CalculatorService } from './calculator.service';
import { CalculatorPdfService } from './calculator-pdf.service';

class PreviewCalcDto {
  @IsString() calculatorType!: CalculatorType;
  @IsObject() inputs!: Record<string, any>;
  @IsOptional() @IsObject() overrides?: Record<string, any>;
}

class CreateCalcDto {
  @IsString() title!: string;
  @IsString() calculatorType!: CalculatorType;
  @IsOptional() @IsString() language?: string;
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() buildingName?: string;
  @IsOptional() @IsString() floorName?: string;
  @IsOptional() @IsString() roomName?: string;
  @IsOptional() @IsString() wallReference?: string;
  @IsOptional() @IsString() workActivity?: string;
  @IsObject() inputs!: Record<string, any>;
  @IsOptional() @IsObject() overrides?: Record<string, any>;
  @IsOptional() @IsString() notes?: string;
}

class UpsertMaterialRateDto {
  @IsString() materialId!: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() supplierId?: string;
  @IsOptional() @IsString() brand?: string;
  @IsOptional() @IsString() specification?: string;
  @IsNumber() @Min(0) localPurchaseRate!: number;
  @IsOptional() @IsNumber() @Min(0) localMarketRate?: number;
  @IsOptional() @IsNumber() @Min(0) ratePerBag?: number;
  @IsOptional() @IsNumber() @Min(0) ratePerKg?: number;
  @IsOptional() @IsNumber() @Min(0) ratePerTonne?: number;
  @IsOptional() @IsNumber() @Min(0) ratePerCft?: number;
  @IsOptional() @IsNumber() @Min(0) ratePerCum?: number;
  @IsOptional() @IsNumber() @Min(0) ratePerSqft?: number;
  @IsOptional() @IsNumber() @Min(0) ratePerSqm?: number;
  @IsOptional() @IsNumber() @Min(0) ratePerPiece?: number;
  @IsOptional() @IsNumber() @Min(0) ratePerLitre?: number;
  @IsOptional() @IsNumber() @Min(0) gstRate?: number;
  @IsOptional() @IsString() effectiveDate?: string;
}

class CreateEstimateDto {
  @IsString() title!: string;
  @IsOptional() @IsString() estimateType?: string;
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() clientName?: string;
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() siteAddress?: string;
  @IsOptional() @IsString() buildingType?: string;
  @IsOptional() @IsNumber() numberOfFloors?: number;
  @IsOptional() @IsString() estimateDate?: string;
  @IsOptional() @IsString() validUntil?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsNumber() @Min(0) gstPercent?: number;
  @IsOptional() @IsString() termsAndConditions?: string;
  @IsOptional() @IsArray() calculationIds?: string[];
  @IsOptional() @IsArray() items?: any[];
}

class UpdateEstimateDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() estimateType?: string;
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() clientName?: string;
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() siteAddress?: string;
  @IsOptional() @IsString() buildingType?: string;
  @IsOptional() @IsNumber() numberOfFloors?: number;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsNumber() @Min(0) gstPercent?: number;
  @IsOptional() @IsString() termsAndConditions?: string;
  @IsOptional() @IsArray() items?: any[];
}

class AddCalcToEstimateDto {
  @IsString() calculationId!: string;
}

class ExcelPreviewDto {
  @IsString() filename!: string;
  @IsString() fileBase64!: string;
  @IsOptional() @IsString() sheetName?: string;
  @IsOptional() @IsObject() columnMapping?: {
    slNoCol?: number;
    nameCol?: number;
    qtyCol?: number;
    unitCol?: number;
    rateCol?: number;
    amountCol?: number;
  };
}

class ExcelImportDto {
  @IsOptional() @IsString() filename?: string;
  @IsOptional() @IsString() fileBase64?: string;
  @IsOptional() @IsString() sheetName?: string;
  @IsOptional() @IsObject() columnMapping?: Record<string, number>;
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() estimateType?: string;
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() clientName?: string;
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() siteAddress?: string;
  @IsOptional() @IsString() buildingType?: string;
  @IsOptional() @IsNumber() numberOfFloors?: number;
  @IsOptional() @IsNumber() @Min(0) gstPercent?: number;
  @IsOptional() @IsArray() items?: any[];
  @IsOptional() @IsArray() warnings?: any[];
}

class UpdateEstimateItemDto {
  @IsOptional() @IsString() slNo?: string;
  @IsOptional() @IsString() ksrbCode?: string;
  @IsOptional() @IsString() workCategory?: string;
  @IsOptional() @IsString() sectionName?: string;
  @IsOptional() @IsString() floorName?: string;
  @IsOptional() @IsString() nameOfWork?: string;
  @IsOptional() @IsString() fullDescription?: string;
  @IsOptional() @IsString() specifications?: string;
  @IsOptional() @IsNumber() @Min(0) quantity?: number;
  @IsOptional() @IsString() unit?: string;
  @IsOptional() @IsString() measurementMethod?: string;
  @IsOptional() @IsNumber() @Min(0) dimLength?: number;
  @IsOptional() @IsNumber() @Min(0) dimWidth?: number;
  @IsOptional() @IsNumber() @Min(0) dimHeight?: number;
  @IsOptional() @IsNumber() @Min(0) dimDepth?: number;
  @IsOptional() @IsNumber() @Min(0) dimCount?: number;
  @IsOptional() @IsString() measurementNotes?: string;
  @IsOptional() @IsNumber() @Min(0) materialRate?: number;
  @IsOptional() @IsNumber() @Min(0) labourRate?: number;
  @IsOptional() @IsNumber() @Min(0) equipmentRate?: number;
  @IsOptional() @IsNumber() @Min(0) rate?: number;
  @IsOptional() @IsNumber() @Min(0) amount?: number;
  @IsOptional() @IsNumber() @Min(0) gstPercent?: number;
  @IsOptional() @IsBoolean() gstIncludedInRate?: boolean;
}

class CreateBoqDto {
  @IsString() title!: string;
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsArray() calculationIds?: string[];
  @IsOptional() @IsArray() customItems?: any[];
  @IsOptional() @IsNumber() @Min(0) equipmentCost?: number;
  @IsOptional() @IsNumber() @Min(0) transportCost?: number;
  @IsOptional() @IsNumber() @Min(0) otherCharges?: number;
  @IsOptional() @IsNumber() @Min(0) discountAmount?: number;
  @IsOptional() @IsNumber() @Min(0) gstRate?: number;
  @IsOptional() @IsString() notes?: string;
}

class AddCalcsToBoqDto {
  @IsArray() calculationIds!: string[];
}

class CreatePrFromBoqDto {
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() requiredDate?: string;
  @IsOptional() @IsBoolean() onlyShortage?: boolean;
}

class CreateQuotationFromBoqDto {
  @IsString() customerId!: string;
  @IsOptional() @IsString() division?: string;
  @IsOptional() @IsString() subject?: string;
}

@ApiTags('Construction Calculator & BOQ')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('calculator')
export class CalculatorController {
  constructor(
    private readonly service: CalculatorService,
    private readonly pdfService: CalculatorPdfService,
  ) {}

  @Get('meta')
  @RequirePermissions(Permission.MATERIALS_READ)
  getMeta(@CurrentUser() user: AuthUser, @Query('siteId') siteId?: string) {
    return this.service.getMeta(user.companyId!, siteId);
  }

  @Post('preview')
  @RequirePermissions(Permission.MATERIALS_READ)
  preview(@Body() body: PreviewCalcDto) {
    return this.service.preview(body);
  }

  @Get('calculations')
  @RequirePermissions(Permission.MATERIALS_READ)
  listCalculations(
    @CurrentUser() user: AuthUser,
    @Query('projectId') projectId?: string,
    @Query('siteId') siteId?: string,
    @Query('calculatorType') calculatorType?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.service.listCalculations(user.companyId!, {
      projectId,
      siteId,
      calculatorType,
      status,
      search,
    });
  }

  @Get('calculations/:id')
  @RequirePermissions(Permission.MATERIALS_READ)
  getCalculation(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.getCalculation(user.companyId!, id);
  }

  @Post('calculations')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  createCalculation(@CurrentUser() user: AuthUser, @Body() body: CreateCalcDto) {
    return this.service.createCalculation(user.companyId!, user.userId, body);
  }

  @Patch('calculations/:id')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  updateCalculation(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.service.updateCalculation(user.companyId!, user.userId, id, body);
  }

  @Post('calculations/:id/duplicate')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  duplicateCalculation(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.duplicateCalculation(user.companyId!, user.userId, id);
  }

  @Post('calculations/:id/approve')
  @RequirePermissions(Permission.QUOTATIONS_APPROVE_INTERNAL)
  approveCalculation(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.approveCalculation(user.companyId!, user.userId, id);
  }

  @Delete('calculations/:id')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  deleteCalculation(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.deleteCalculation(user.companyId!, user.userId, id);
  }

  @Get('calculations/:id/pdf')
  @RequirePermissions(Permission.MATERIALS_READ)
  async getCalculationPdf(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { filename, buffer } = await this.pdfService.generateCalculationPdf(user.companyId!, id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    res.send(buffer);
  }

  @Put('material-rates')
  @RequirePermissions(Permission.MATERIALS_WRITE)
  upsertMaterialRate(@CurrentUser() user: AuthUser, @Body() body: UpsertMaterialRateDto) {
    return this.service.upsertMaterialRate(user.companyId!, user.userId, body);
  }

  @Get('boqs')
  @RequirePermissions(Permission.MATERIALS_READ)
  listBoqs(
    @CurrentUser() user: AuthUser,
    @Query('projectId') projectId?: string,
    @Query('siteId') siteId?: string,
  ) {
    return this.service.listBoqs(user.companyId!, projectId, siteId);
  }

  @Get('boqs/:id')
  @RequirePermissions(Permission.MATERIALS_READ)
  getBoq(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.getBoq(user.companyId!, id);
  }

  @Post('boqs')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  createBoq(@CurrentUser() user: AuthUser, @Body() body: CreateBoqDto) {
    return this.service.createBoq(user.companyId!, user.userId, body);
  }

  @Post('boqs/:id/add-calculations')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  addCalculationsToBoq(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: AddCalcsToBoqDto,
  ) {
    return this.service.addCalculationsToBoq(user.companyId!, user.userId, id, body.calculationIds);
  }

  @Post('boqs/:id/approve')
  @RequirePermissions(Permission.QUOTATIONS_APPROVE_INTERNAL)
  approveBoq(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.approveBoq(user.companyId!, user.userId, id);
  }

  @Get('boqs/:id/inventory-check')
  @RequirePermissions(Permission.INVENTORY_READ)
  checkBoqInventoryShortage(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('siteId') siteId?: string,
  ) {
    return this.service.checkBoqInventoryShortage(user.companyId!, id, siteId);
  }

  @Post('boqs/:id/create-pr')
  @RequirePermissions(Permission.PR_WRITE)
  createPurchaseRequisitionFromBoq(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: CreatePrFromBoqDto,
  ) {
    return this.service.createPurchaseRequisitionFromBoq(user.companyId!, user.userId, id, body);
  }

  @Post('boqs/:id/create-quotation')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  createQuotationFromBoq(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: CreateQuotationFromBoqDto,
  ) {
    return this.service.createQuotationFromBoq(user.companyId!, user.userId, id, body);
  }

  @Get('boqs/:id/pdf')
  @RequirePermissions(Permission.MATERIALS_READ)
  async getBoqPdf(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { filename, buffer } = await this.pdfService.generateBoqPdf(user.companyId!, id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    res.send(buffer);
  }

  // Construction Estimates, Excel Import & Reports
  @Get('reports')
  @RequirePermissions(Permission.MATERIALS_READ)
  getCalculatorReports(
    @CurrentUser() user: AuthUser,
    @Query('type') type = 'MATERIAL_QUANTITY',
    @Query('projectId') projectId?: string,
    @Query('siteId') siteId?: string,
  ) {
    return this.service.getCalculatorReports(user.companyId!, type, { projectId, siteId });
  }

  @Get('estimates')
  @RequirePermissions(Permission.MATERIALS_READ)
  listEstimates(
    @CurrentUser() user: AuthUser,
    @Query('projectId') projectId?: string,
    @Query('siteId') siteId?: string,
  ) {
    return this.service.listEstimates(user.companyId!, projectId, siteId);
  }

  @Post('estimates/excel-preview')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  previewExcelEstimate(@Body() body: ExcelPreviewDto) {
    return this.service.previewExcelEstimate(body);
  }

  @Post('estimates/excel-import')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  importExcelEstimate(@CurrentUser() user: AuthUser, @Body() body: ExcelImportDto) {
    return this.service.importExcelEstimate(user.companyId!, user.userId, body);
  }

  @Get('estimates/:id')
  @RequirePermissions(Permission.MATERIALS_READ)
  getEstimate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.getEstimate(user.companyId!, id);
  }

  @Post('estimates')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  createEstimate(@CurrentUser() user: AuthUser, @Body() body: CreateEstimateDto) {
    return this.service.createEstimate(user.companyId!, user.userId, body);
  }

  @Patch('estimates/:id')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  updateEstimate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateEstimateDto,
  ) {
    return this.service.updateEstimate(user.companyId!, user.userId, id, body);
  }

  @Post('estimates/:id/add-calculation')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  addCalculationToEstimate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: AddCalcToEstimateDto,
  ) {
    return this.service.addCalculationToEstimate(user.companyId!, user.userId, id, body.calculationId);
  }

  @Post('estimates/:id/approve')
  @RequirePermissions(Permission.QUOTATIONS_APPROVE_INTERNAL)
  approveEstimate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.approveEstimate(user.companyId!, user.userId, id);
  }

  @Delete('estimates/:id')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  deleteEstimate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.deleteEstimate(user.companyId!, user.userId, id);
  }

  @Patch('estimates/:id/items/:itemId')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  updateEstimateItem(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() body: UpdateEstimateItemDto,
  ) {
    return this.service.updateEstimateItem(user.companyId!, user.userId, id, itemId, body);
  }

  @Post('estimates/:id/items/:itemId/duplicate')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  duplicateEstimateItem(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
  ) {
    return this.service.duplicateEstimateItem(user.companyId!, user.userId, id, itemId);
  }

  @Delete('estimates/:id/items/:itemId')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  deleteEstimateItem(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
  ) {
    return this.service.deleteEstimateItem(user.companyId!, user.userId, id, itemId);
  }

  @Get('estimates/:id/inventory-check')
  @RequirePermissions(Permission.INVENTORY_READ)
  checkEstimateInventoryShortage(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('siteId') siteId?: string,
  ) {
    return this.service.checkEstimateInventoryShortage(user.companyId!, id, siteId);
  }

  @Post('estimates/:id/create-pr')
  @RequirePermissions(Permission.PR_WRITE)
  createPrFromEstimate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: CreatePrFromBoqDto,
  ) {
    return this.service.createPrFromEstimate(user.companyId!, user.userId, id, body);
  }

  @Get('estimates/:id/pdf')
  @RequirePermissions(Permission.MATERIALS_READ)
  async getEstimatePdf(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { filename, buffer } = await this.pdfService.generateEstimatePdf(user.companyId!, id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    res.send(buffer);
  }
}
