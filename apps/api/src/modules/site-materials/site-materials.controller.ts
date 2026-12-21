import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  MaterialReturnType,
  MaterialWastageReason,
  PaymentMode,
  PurchaseDestinationType,
} from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import type { Response } from 'express';
import { Permission } from '@buildtrack/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { SiteMaterialReportType, SiteMaterialsService } from './site-materials.service';
import { SiteMaterialsPdfService } from './site-materials-pdf.service';

class CreatePurchaseInvoiceDto {
  @IsString() purchaseDate!: string;
  @IsString() siteId!: string;
  @IsString() supplierId!: string;
  @IsOptional() @IsEnum(PurchaseDestinationType) purchaseRoute?: PurchaseDestinationType;
  @IsOptional() @IsString() poId?: string;
  @IsOptional() @IsString() invoiceNumber?: string;
  @IsOptional() @IsString() invoiceAttachmentUrl?: string;
  @IsOptional() @IsNumber() @Min(0) transportCharges?: number;
  @IsOptional() @IsNumber() @Min(0) loadingUnloading?: number;
  @IsOptional() @IsNumber() @Min(0) discountAmount?: number;
  @IsOptional() @IsEnum(PaymentMode) paymentMode?: PaymentMode;
  @IsOptional() @IsNumber() @Min(0) paidNowAmount?: number;
  @IsOptional() @IsString() notes?: string;
  @IsArray() items!: any[];
}

class CreateSupplierPaymentDto {
  @IsString() paymentDate!: string;
  @IsString() supplierId!: string;
  @IsOptional() @IsString() purchaseInvoiceId?: string;
  @IsString() siteId!: string;
  @IsNumber() @Min(0.01) amount!: number;
  @IsOptional() @IsEnum(PaymentMode) paymentMode?: PaymentMode;
  @IsOptional() @IsString() referenceNo?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
}

class CreateSiteGrnDto {
  @IsString() poId!: string;
  @IsString() receivedDate!: string;
  @IsOptional() @IsString() challanNumber?: string;
  @IsOptional() @IsString() invoiceNumber?: string;
  @IsOptional() @IsString() vehicleNumber?: string;
  @IsOptional() @IsArray() photoUrls?: string[];
  @IsOptional() @IsString() remarks?: string;
  @IsOptional() @IsBoolean() supervisorApproveNow?: boolean;
  @IsArray() items!: any[];
}

class CreateIssueDto {
  @IsString() issueDate!: string;
  @IsString() siteId!: string;
  @IsString() materialId!: string;
  @IsNumber() @Min(0.001) issuedQty!: number;
  @IsString() workActivity!: string;
  @IsOptional() @IsString() floorArea?: string;
  @IsString() issuedTo!: string;
  @IsOptional() @IsString() receivedBy?: string;
  @IsOptional() @IsString() remarks?: string;
  @IsOptional() @IsBoolean() approveImmediately?: boolean;
}

class CreateConsumptionDto {
  @IsString() consumptionDate!: string;
  @IsString() siteId!: string;
  @IsString() materialId!: string;
  @IsOptional() @IsString() issueId?: string;
  @IsString() workActivity!: string;
  @IsOptional() @IsString() floorArea?: string;
  @IsNumber() @Min(0.001) consumedQty!: number;
  @IsOptional() @IsString() remarks?: string;
}

class CreateReturnDto {
  @IsEnum(MaterialReturnType) returnType!: MaterialReturnType;
  @IsString() returnDate!: string;
  @IsString() siteId!: string;
  @IsString() materialId!: string;
  @IsOptional() @IsString() supplierId?: string;
  @IsNumber() @Min(0.001) returnQty!: number;
  @IsOptional() @IsNumber() @Min(0) unitCost?: number;
  @IsOptional() @IsString() condition?: string;
  @IsString() reason!: string;
  @IsOptional() @IsString() creditNoteNumber?: string;
  @IsOptional() @IsString() refundAdjustment?: string;
  @IsString() returnedBy!: string;
  @IsOptional() @IsString() receivedBy?: string;
  @IsOptional() @IsBoolean() approveImmediately?: boolean;
}

class CreateWastageDto {
  @IsString() wastageDate!: string;
  @IsString() siteId!: string;
  @IsString() materialId!: string;
  @IsString() workActivity!: string;
  @IsNumber() @Min(0.001) wastageQty!: number;
  @IsEnum(MaterialWastageReason) reason!: MaterialWastageReason;
  @IsOptional() @IsBoolean() deductFromStoreStock?: boolean;
  @IsOptional() @IsArray() photoUrls?: string[];
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsBoolean() approveImmediately?: boolean;
}

class CreateAdjustmentDto {
  @IsString() adjustmentDate!: string;
  @IsString() siteId!: string;
  @IsString() materialId!: string;
  @IsNumber() quantityDelta!: number;
  @IsString() reason!: string;
  @IsOptional() @IsBoolean() approveImmediately?: boolean;
}

class UpsertConfigDto {
  @IsString() siteId!: string;
  @IsString() materialId!: string;
  @IsNumber() @Min(0) reorderLevel!: number;
  @IsOptional() @IsNumber() @Min(0) budgetAmount?: number;
}

@ApiTags('Site Materials')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('site-materials')
export class SiteMaterialsController {
  constructor(
    private readonly service: SiteMaterialsService,
    private readonly pdfService: SiteMaterialsPdfService,
  ) {}

  @Get('sites')
  @RequirePermissions(Permission.INVENTORY_READ)
  listSites(@CurrentUser() user: AuthUser) {
    return this.service.listCompanySites(user.companyId!);
  }

  @Get('supplier-balances')
  @RequirePermissions(Permission.INVENTORY_READ)
  getSupplierBalances(
    @CurrentUser() user: AuthUser,
    @Query('supplierId') supplierId?: string,
    @Query('siteId') siteId?: string,
    @Query('materialId') materialId?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('search') search?: string,
  ) {
    return this.service.getSupplierBalancesReport(user.companyId!, {
      supplierId,
      siteId,
      materialId,
      fromDate,
      toDate,
      search,
    });
  }

  @Get('sites/:siteId/dashboard')
  @RequirePermissions(Permission.INVENTORY_READ)
  getSiteDashboard(
    @CurrentUser() user: AuthUser,
    @Param('siteId') siteId: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('category') category?: string,
    @Query('supplierId') supplierId?: string,
    @Query('search') search?: string,
  ) {
    return this.service.getSiteDashboard(user.companyId!, siteId, {
      fromDate,
      toDate,
      category,
      supplierId,
      search,
    });
  }

  @Get('sites/:siteId/reports')
  @RequirePermissions(Permission.INVENTORY_READ)
  getReport(
    @CurrentUser() user: AuthUser,
    @Param('siteId') siteId: string,
    @Query('type') type: SiteMaterialReportType = 'AVAILABLE_STOCK',
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('category') category?: string,
    @Query('supplierId') supplierId?: string,
    @Query('search') search?: string,
  ) {
    return this.service.getSiteReport(user.companyId!, siteId, type, {
      fromDate,
      toDate,
      category,
      supplierId,
      search,
    });
  }

  @Get('sites/:siteId/reports/pdf')
  @RequirePermissions(Permission.INVENTORY_READ)
  async getReportPdf(
    @CurrentUser() user: AuthUser,
    @Param('siteId') siteId: string,
    @Query('type') type: SiteMaterialReportType = 'AVAILABLE_STOCK',
    @Query() query: any,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.pdfService.generateReportPdf(
      user.companyId!,
      siteId,
      type,
      query,
    );
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Post('purchases')
  @RequirePermissions(Permission.PO_WRITE)
  recordPurchase(@CurrentUser() user: AuthUser, @Body() body: CreatePurchaseInvoiceDto) {
    return this.service.recordMaterialPurchase(user.companyId!, user, body);
  }

  @Post('supplier-payments')
  @RequirePermissions(Permission.ACCOUNTING_POST)
  recordSupplierPayment(@CurrentUser() user: AuthUser, @Body() body: CreateSupplierPaymentDto) {
    return this.service.recordSupplierPayment(user.companyId!, user, body);
  }

  @Post('grns')
  @RequirePermissions(Permission.GRN_WRITE)
  createGrn(@CurrentUser() user: AuthUser, @Body() body: CreateSiteGrnDto) {
    return this.service.createSiteGrn(user.companyId!, user, body);
  }

  @Post('grns/:id/approve')
  @RequirePermissions(Permission.SITE_MATERIALS_APPROVE)
  approveGrn(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.approvePendingGrn(user.companyId!, user, id);
  }

  @Post('issues')
  @RequirePermissions(Permission.MATERIAL_CONSUMPTION_WRITE)
  recordIssue(@CurrentUser() user: AuthUser, @Body() body: CreateIssueDto) {
    return this.service.recordMaterialIssue(user.companyId!, user, body);
  }

  @Post('issues/:id/approve')
  @RequirePermissions(Permission.SITE_MATERIALS_APPROVE)
  approveIssue(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.approveMaterialIssue(user.companyId!, user, id);
  }

  @Post('consumptions')
  @RequirePermissions(Permission.MATERIAL_CONSUMPTION_WRITE)
  recordConsumption(@CurrentUser() user: AuthUser, @Body() body: CreateConsumptionDto) {
    return this.service.recordConsumption(user.companyId!, user, body);
  }

  @Post('returns')
  @RequirePermissions(Permission.MATERIAL_WASTAGE_RETURN_WRITE)
  createReturn(@CurrentUser() user: AuthUser, @Body() body: CreateReturnDto) {
    return this.service.createReturn(user.companyId!, user, body);
  }

  @Post('returns/:id/approve')
  @RequirePermissions(Permission.SITE_MATERIALS_APPROVE)
  approveReturn(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.approveReturn(user.companyId!, user, id);
  }

  @Post('wastages')
  @RequirePermissions(Permission.MATERIAL_WASTAGE_RETURN_WRITE)
  createWastage(@CurrentUser() user: AuthUser, @Body() body: CreateWastageDto) {
    return this.service.createWastage(user.companyId!, user, body);
  }

  @Post('wastages/:id/approve')
  @RequirePermissions(Permission.SITE_MATERIALS_APPROVE)
  approveWastage(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.approveWastage(user.companyId!, user, id);
  }

  @Post('adjustments')
  @RequirePermissions(Permission.INVENTORY_READ)
  createAdjustment(@CurrentUser() user: AuthUser, @Body() body: CreateAdjustmentDto) {
    return this.service.createStockAdjustment(user.companyId!, user, body);
  }

  @Post('adjustments/:id/approve')
  @RequirePermissions(Permission.SITE_MATERIALS_APPROVE)
  approveAdjustment(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.approveStockAdjustment(user.companyId!, user, id);
  }

  @Post('configs')
  @RequirePermissions(Permission.MATERIALS_WRITE)
  upsertConfig(@CurrentUser() user: AuthUser, @Body() body: UpsertConfigDto) {
    return this.service.upsertSiteMaterialConfig(user.companyId!, body);
  }
}
