import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PurchaseDestinationType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Permission } from '@buildtrack/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ProcurementService } from './procurement.service';

class CreateSupplierDto {
  @IsString() code!: string;
  @IsString() name!: string;
  @IsOptional() @IsString() gstin?: string;
  @IsOptional() @IsString() pan?: string;
  @IsOptional() @IsString() stateCode?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() contactPerson?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsInt() @Min(0) paymentTermsDays?: number;
  @IsOptional() @IsString() bankDetails?: string;
}

class CreateMaterialDto {
  @IsString() sku!: string;
  @IsString() name!: string;
  @IsString() category!: string;
  @IsString() uom!: string;
  @IsOptional() @IsString() hsnCode?: string;
  @IsOptional() @IsNumber() @Min(0) gstRate?: number;
  @IsOptional() @IsNumber() @Min(0) reorderLevel?: number;
  @IsOptional() @IsNumber() @Min(0) standardRate?: number;
}

class UpdateMaterialDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() uom?: string;
  @IsOptional() @IsString() hsnCode?: string;
  @IsOptional() @IsNumber() @Min(0) gstRate?: number;
  @IsOptional() @IsNumber() @Min(0) reorderLevel?: number;
  @IsOptional() @IsNumber() @Min(0) standardRate?: number;
}

class PrItemDto {
  @IsString() materialId!: string;
  @IsNumber() @Min(0.001) quantity!: number;
  @IsOptional() @IsNumber() @Min(0) estimatedRate?: number;
  @IsOptional() @IsString() remarks?: string;
}

class CreatePrDto {
  @IsString() projectId!: string;
  @IsString() siteId!: string;
  @IsOptional() @IsString() customerId?: string;
  @IsString() requiredDate!: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => PrItemDto) items!: PrItemDto[];
}

class QuotationItemDto {
  @IsString() materialId!: string;
  @IsNumber() @Min(0.001) quantity!: number;
  @IsNumber() @Min(0) unitRate!: number;
  @IsOptional() @IsNumber() @Min(0) gstRate?: number;
  @IsOptional() @IsInt() @Min(0) deliveryDays?: number;
}

class CreateQuotationDto {
  @IsString() prId!: string;
  @IsString() supplierId!: string;
  @IsString() quoteDate!: string;
  @IsOptional() @IsString() validUntil?: string;
  @IsOptional() @IsNumber() @Min(0) freightAmount?: number;
  @IsOptional() @IsString() notes?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => QuotationItemDto) items!: QuotationItemDto[];
}

class PoItemDto {
  @IsString() materialId!: string;
  @IsNumber() @Min(0.001) orderedQty!: number;
  @IsNumber() @Min(0) unitRate!: number;
  @IsOptional() @IsNumber() @Min(0) gstRate?: number;
}

class CreatePoDto {
  @IsOptional() @IsString() prId?: string;
  @IsOptional() @IsString() quotationId?: string;
  @IsString() supplierId!: string;
  @IsString() projectId!: string;
  @IsOptional() @IsString() siteId?: string;
  @IsEnum(PurchaseDestinationType) destinationType!: PurchaseDestinationType;
  @IsString() orderDate!: string;
  @IsOptional() @IsString() expectedDeliveryDate?: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => PoItemDto) items!: PoItemDto[];
}

class GrnItemDto {
  @IsString() poItemId!: string;
  @IsNumber() @Min(0.001) acceptedQty!: number;
  @IsOptional() @IsNumber() @Min(0) rejectedQty?: number;
  @IsOptional() @IsString() remarks?: string;
}

class CreateGrnDto {
  @IsString() poId!: string;
  @IsString() receivedDate!: string;
  @IsOptional() @IsString() challanNumber?: string;
  @IsOptional() @IsString() invoiceNumber?: string;
  @IsOptional() @IsString() vehicleNumber?: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => GrnItemDto) items!: GrnItemDto[];
}

@ApiTags('Procurement & GRN')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('procurement')
export class ProcurementController {
  constructor(private readonly procurementService: ProcurementService) {}

  @Get('suppliers')
  @RequirePermissions(Permission.SUPPLIERS_READ)
  listSuppliers(@CurrentUser() user: AuthUser) {
    return this.procurementService.listSuppliers(user.companyId!);
  }

  @Post('suppliers')
  @RequirePermissions(Permission.SUPPLIERS_WRITE)
  createSupplier(@CurrentUser() user: AuthUser, @Body() body: CreateSupplierDto) {
    return this.procurementService.createSupplier(user.companyId!, user.userId, body);
  }

  @Get('materials')
  @RequirePermissions(Permission.MATERIALS_READ)
  listMaterials(@CurrentUser() user: AuthUser) {
    return this.procurementService.listMaterials(user.companyId!);
  }

  @Post('materials')
  @RequirePermissions(Permission.MATERIALS_WRITE)
  createMaterial(@CurrentUser() user: AuthUser, @Body() body: CreateMaterialDto) {
    return this.procurementService.createMaterial(user.companyId!, user.userId, body);
  }

  @Patch('materials/:id')
  @RequirePermissions(Permission.MATERIALS_WRITE)
  updateMaterial(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateMaterialDto,
  ) {
    return this.procurementService.updateMaterial(user.companyId!, user.userId, id, body);
  }

  @Get('requisitions')
  @RequirePermissions(Permission.PR_READ)
  listRequisitions(@CurrentUser() user: AuthUser) {
    return this.procurementService.listRequisitions(user.companyId!);
  }

  @Post('requisitions')
  @RequirePermissions(Permission.PR_WRITE)
  createRequisition(@CurrentUser() user: AuthUser, @Body() body: CreatePrDto) {
    return this.procurementService.createRequisition(user.companyId!, user.userId, body);
  }

  @Post('requisitions/:id/approve')
  @RequirePermissions(Permission.PR_APPROVE)
  approveRequisition(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.procurementService.decideRequisition(user.companyId!, user.userId, id, 'APPROVED');
  }

  @Post('requisitions/:id/reject')
  @RequirePermissions(Permission.PR_APPROVE)
  rejectRequisition(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.procurementService.decideRequisition(user.companyId!, user.userId, id, 'REJECTED');
  }

  @Post('quotations')
  @RequirePermissions(Permission.PO_WRITE)
  createQuotation(@CurrentUser() user: AuthUser, @Body() body: CreateQuotationDto) {
    return this.procurementService.createQuotation(user.companyId!, user.userId, body);
  }

  @Post('quotations/:id/select')
  @RequirePermissions(Permission.PO_APPROVE)
  selectQuotation(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.procurementService.selectQuotation(user.companyId!, user.userId, id);
  }

  @Get('purchase-orders')
  @RequirePermissions(Permission.PO_READ)
  listPurchaseOrders(@CurrentUser() user: AuthUser) {
    return this.procurementService.listPurchaseOrders(user.companyId!);
  }

  @Post('purchase-orders')
  @RequirePermissions(Permission.PO_WRITE)
  createPurchaseOrder(@CurrentUser() user: AuthUser, @Body() body: CreatePoDto) {
    return this.procurementService.createPurchaseOrder(user.companyId!, user.userId, body);
  }

  @Post('purchase-orders/:id/approve')
  @RequirePermissions(Permission.PO_APPROVE)
  approvePurchaseOrder(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.procurementService.approvePurchaseOrder(user.companyId!, user.userId, id);
  }

  @Get('grns')
  @RequirePermissions(Permission.PO_READ)
  listGrns(@CurrentUser() user: AuthUser) {
    return this.procurementService.listGrns(user.companyId!);
  }

  @Post('grns')
  @RequirePermissions(Permission.GRN_WRITE)
  createGrn(@CurrentUser() user: AuthUser, @Body() body: CreateGrnDto) {
    return this.procurementService.createGrn(user.companyId!, user.userId, body);
  }
}
