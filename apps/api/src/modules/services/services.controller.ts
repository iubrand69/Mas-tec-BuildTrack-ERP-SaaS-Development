import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  AmcBillingFrequency,
  PaymentMode,
  TechnicianPayoutModel,
  WarrantyType,
} from '@prisma/client';
import { IsArray, IsBoolean, IsEnum, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Permission } from '@buildtrack/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ServicesService } from './services.service';

class CreateCatalogItemDto {
  @IsString() code!: string;
  @IsString() name!: string;
  @IsString() category!: string;
  @IsNumber() @Min(0) baseFee!: number;
  @IsOptional() @IsNumber() @Min(0) gstRate?: number;
  @IsOptional() @IsInt() @Min(5) estimatedMinutes?: number;
}

class CreateTechnicianDto {
  @IsString() code!: string;
  @IsString() fullName!: string;
  @IsOptional() @IsString() phone?: string;
  @IsString() specialty!: string;
  @IsOptional() @IsString() serviceZone?: string;
  @IsOptional() @IsEnum(TechnicianPayoutModel) payoutModel?: TechnicianPayoutModel;
  @IsOptional() @IsNumber() @Min(0) baseRate?: number;
  @IsOptional() @IsNumber() @Min(0) commissionPercent?: number;
  @IsOptional() @IsString() userId?: string;
  @IsOptional() @IsString() labourWorkerId?: string;
}

class CreateBookingDto {
  @IsString() customerId!: string;
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() serviceItemId?: string;
  @IsOptional() @IsString() technicianId?: string;
  @IsOptional() @IsString() amcContractId?: string;
  @IsOptional() @IsString() warrantyId?: string;
  @IsString() title!: string;
  @IsOptional() @IsString() serviceCategory?: string;
  @IsOptional() @IsString() serviceAddress?: string;
  @IsString() scheduledAt!: string;
  @IsOptional() @IsString() priority?: string;
  @IsOptional() @IsNumber() @Min(0) labourCharge?: number;
  @IsOptional() @IsNumber() @Min(0) visitingCharge?: number;
  @IsOptional() @IsNumber() @Min(0) advanceReceived?: number;
  @IsOptional() @IsString() customerComplaint?: string;
  @IsOptional() @IsString() notes?: string;
}

class UpdateBookingDetailsDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() technicianId?: string;
  @IsOptional() @IsString() scheduledAt?: string;
  @IsOptional() @IsString() serviceAddress?: string;
  @IsOptional() @IsString() serviceCategory?: string;
  @IsOptional() @IsString() priority?: string;
  @IsOptional() @IsString() checkInAt?: string;
  @IsOptional() @IsString() checkOutAt?: string;
  @IsOptional() @IsString() customerComplaint?: string;
  @IsOptional() @IsString() inspectionFindings?: string;
  @IsOptional() @IsString() workPerformed?: string;
  @IsOptional() @IsString() additionalWorkApproved?: string;
  @IsOptional() @IsNumber() @Min(0) visitingCharge?: number;
  @IsOptional() @IsNumber() @Min(0) labourCharge?: number;
  @IsOptional() @IsNumber() @Min(0) transportCharge?: number;
  @IsOptional() @IsNumber() @Min(0) additionalCharge?: number;
  @IsOptional() @IsNumber() @Min(0) discountAmount?: number;
  @IsOptional() @IsNumber() @Min(0) advanceReceived?: number;
  @IsOptional() @IsString() technicianRemarks?: string;
  @IsOptional() @IsString() customerRemarks?: string;
  @IsOptional() @IsBoolean() customerConfirmed?: boolean;
  @IsOptional() @IsBoolean() adminApproved?: boolean;
  @IsOptional() @IsArray() @IsString({ each: true }) beforePhotos?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) afterPhotos?: string[];
  @IsOptional() @IsString() notes?: string;
}

class UpdateCatalogItemDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsNumber() @Min(0) baseFee?: number;
  @IsOptional() @IsNumber() @Min(0) gstRate?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

class CreateServiceQuotationDto {
  @IsString() quotationDate!: string;
  @IsOptional() @IsString() validUntil?: string;
  @IsOptional() @IsNumber() @Min(0) visitingCharge?: number;
  @IsOptional() @IsNumber() @Min(0) labourCharge?: number;
  @IsOptional() @IsNumber() @Min(0) materialCharge?: number;
  @IsOptional() @IsNumber() @Min(0) transportCharge?: number;
  @IsOptional() @IsNumber() @Min(0) additionalCharge?: number;
  @IsOptional() @IsNumber() @Min(0) discountAmount?: number;
  @IsOptional() @IsNumber() @Min(0) gstRate?: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsArray() items?: Array<{
    description: string;
    hsnSac?: string;
    itemType?: string;
    materialId?: string;
    qty: number;
    unitPrice: number;
  }>;
}

class ApproveQuotationDto {
  @IsOptional() @IsString() approvedByCustomerName?: string;
}

class CancelInvoiceDto {
  @IsOptional() @IsString() reason?: string;
}

class AssignTechnicianDto {
  @IsString() technicianId!: string;
}

class ConsumeJobMaterialDto {
  @IsString() warehouseId!: string;
  @IsString() materialId!: string;
  @IsNumber() @Min(0.001) quantity!: number;
  @IsOptional() @IsString() notes?: string;
}

class CompleteBookingDto {
  @IsOptional() @IsNumber() @Min(0) labourCharge?: number;
  @IsOptional() @IsNumber() @Min(0.1) hoursSpent?: number;
  @IsOptional() @IsString() notes?: string;
}

class CreateAmcDto {
  @IsString() customerId!: string;
  @IsOptional() @IsString() projectId?: string;
  @IsString() title!: string;
  @IsString() startDate!: string;
  @IsString() endDate!: string;
  @IsNumber() @Min(0) contractValue!: number;
  @IsOptional() @IsNumber() @Min(0) gstRate?: number;
  @IsOptional() @IsEnum(AmcBillingFrequency) billingFrequency?: AmcBillingFrequency;
  @IsOptional() @IsInt() @Min(1) includedVisits?: number;
  @IsOptional() @IsString() notes?: string;
}

class InvoiceAmcDto {
  @IsString() invoiceDate!: string;
  @IsOptional() @IsNumber() @Min(1) amount?: number;
  @IsOptional() @IsNumber() @Min(0) gstRate?: number;
  @IsOptional() @IsString() notes?: string;
}

class CreateDirectInvoiceDto {
  @IsString() customerId!: string;
  @IsOptional() @IsString() projectId?: string;
  @IsString() invoiceDate!: string;
  @IsNumber() @Min(1) subtotal!: number;
  @IsNumber() @Min(0) gstRate!: number;
  @IsOptional() @IsString() sacCode?: string;
  @IsOptional() @IsString() notes?: string;
}

class UpdateInvoiceGstDto {
  @IsNumber() @Min(0) gstRate!: number;
  @IsOptional() @IsString() sacCode?: string;
}

class CreatePreventiveDto {
  @IsString() title!: string;
  @IsString() customerId!: string;
  @IsOptional() @IsString() amcContractId?: string;
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() assignedTechnicianId?: string;
  @IsString() assetOrArea!: string;
  @IsInt() @Min(1) frequencyDays!: number;
  @IsString() nextDueDate!: string;
}

class CreateWarrantyDto {
  @IsString() customerId!: string;
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() serviceBookingId?: string;
  @IsString() itemOrWorkDescription!: string;
  @IsOptional() @IsEnum(WarrantyType) warrantyType?: WarrantyType;
  @IsString() startDate!: string;
  @IsString() endDate!: string;
  @IsOptional() @IsString() terms?: string;
}

class InvoiceBookingDto {
  @IsString() invoiceDate!: string;
  @IsOptional() @IsNumber() @Min(0) gstRate?: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsBoolean() autoComplete?: boolean;
}

class RecordInvoicePaymentDto {
  @IsString() paymentDate!: string;
  @IsNumber() @Min(0.01) amount!: number;
  @IsEnum(PaymentMode) paymentMode!: PaymentMode;
  @IsOptional() @IsString() referenceNo?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
}

class PayTechnicianEarningDto {
  @IsString() paymentDate!: string;
  @IsEnum(PaymentMode) paymentMode!: PaymentMode;
  @IsOptional() @IsString() referenceNo?: string;
}

@ApiTags('Handyman, Technicians, AMC, PM, Warranty & Invoicing')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Get('catalog')
  @RequirePermissions(Permission.SERVICES_READ)
  listCatalog(@CurrentUser() user: AuthUser) {
    return this.servicesService.listCatalog(user.companyId!);
  }

  @Post('catalog')
  @RequirePermissions(Permission.SERVICES_WRITE)
  createCatalog(@CurrentUser() user: AuthUser, @Body() body: CreateCatalogItemDto) {
    return this.servicesService.createCatalogItem(user.companyId!, user.userId, body);
  }

  @Patch('catalog/:id')
  @RequirePermissions(Permission.SERVICES_WRITE)
  updateCatalog(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateCatalogItemDto,
  ) {
    return this.servicesService.updateCatalogItem(user.companyId!, user.userId, id, body);
  }

  @Get('technicians')
  @RequirePermissions(Permission.SERVICES_READ)
  listTechnicians(@CurrentUser() user: AuthUser) {
    return this.servicesService.listTechnicians(user.companyId!);
  }

  @Post('technicians')
  @RequirePermissions(Permission.TECHNICIANS_WRITE)
  createTechnician(@CurrentUser() user: AuthUser, @Body() body: CreateTechnicianDto) {
    return this.servicesService.createTechnician(user.companyId!, user.userId, body);
  }

  @Get('bookings')
  @RequirePermissions(Permission.SERVICES_READ)
  listBookings(@CurrentUser() user: AuthUser) {
    return this.servicesService.listBookings(user.companyId!);
  }

  @Post('bookings')
  @RequirePermissions(Permission.SERVICES_WRITE)
  createBooking(@CurrentUser() user: AuthUser, @Body() body: CreateBookingDto) {
    return this.servicesService.createBooking(user.companyId!, user.userId, body);
  }

  @Patch('bookings/:id/assign')
  @RequirePermissions(Permission.SERVICES_WRITE)
  assignTechnician(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: AssignTechnicianDto,
  ) {
    return this.servicesService.assignTechnician(
      user.companyId!,
      user.userId,
      id,
      body.technicianId,
    );
  }

  @Patch('bookings/:id/details')
  @RequirePermissions(Permission.SERVICES_WRITE)
  updateBookingDetails(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateBookingDetailsDto,
  ) {
    return this.servicesService.updateBookingDetails(
      user.companyId!,
      user.userId,
      id,
      body,
    );
  }

  @Post('bookings/:id/quotations')
  @RequirePermissions(Permission.SERVICES_WRITE)
  createQuotation(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: CreateServiceQuotationDto,
  ) {
    return this.servicesService.createQuotation(
      user.companyId!,
      user.userId,
      id,
      body,
    );
  }

  @Post('quotations/:id/approve')
  @RequirePermissions(Permission.SERVICES_WRITE)
  approveQuotation(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: ApproveQuotationDto,
  ) {
    return this.servicesService.approveQuotation(
      user.companyId!,
      user.userId,
      id,
      body.approvedByCustomerName,
    );
  }

  @Post('bookings/:id/materials')
  @RequirePermissions(Permission.SERVICES_WRITE, Permission.MATERIAL_CONSUMPTION_WRITE)
  consumeMaterial(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: ConsumeJobMaterialDto,
  ) {
    return this.servicesService.consumeJobMaterial(user.companyId!, user.userId, id, body);
  }

  @Post('bookings/:id/complete')
  @RequirePermissions(Permission.SERVICES_WRITE)
  completeBooking(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: CompleteBookingDto,
  ) {
    return this.servicesService.completeBooking(user.companyId!, user.userId, id, body);
  }

  @Post('bookings/:id/invoice')
  @RequirePermissions(Permission.SERVICE_INVOICE_WRITE)
  invoiceBooking(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: InvoiceBookingDto,
  ) {
    return this.servicesService.invoiceBooking(user.companyId!, user.userId, id, body);
  }

  @Get('amcs')
  @RequirePermissions(Permission.SERVICES_READ)
  listAmcs(@CurrentUser() user: AuthUser) {
    return this.servicesService.listAmcs(user.companyId!);
  }

  @Post('amcs')
  @RequirePermissions(Permission.AMC_WRITE)
  createAmc(@CurrentUser() user: AuthUser, @Body() body: CreateAmcDto) {
    return this.servicesService.createAmc(user.companyId!, user.userId, body);
  }

  @Post('amcs/:id/invoice')
  @RequirePermissions(Permission.SERVICE_INVOICE_WRITE)
  invoiceAmc(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: InvoiceAmcDto,
  ) {
    return this.servicesService.invoiceAmc(user.companyId!, user.userId, id, body);
  }

  @Get('preventive-schedules')
  @RequirePermissions(Permission.SERVICES_READ)
  listPreventive(@CurrentUser() user: AuthUser) {
    return this.servicesService.listPreventiveSchedules(user.companyId!);
  }

  @Post('preventive-schedules')
  @RequirePermissions(Permission.AMC_WRITE)
  createPreventive(@CurrentUser() user: AuthUser, @Body() body: CreatePreventiveDto) {
    return this.servicesService.createPreventiveSchedule(user.companyId!, user.userId, body);
  }

  @Post('preventive-schedules/:id/generate-job')
  @RequirePermissions(Permission.SERVICES_WRITE)
  generateJob(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.servicesService.generateJobFromPreventiveSchedule(
      user.companyId!,
      user.userId,
      id,
    );
  }

  @Get('warranties')
  @RequirePermissions(Permission.SERVICES_READ)
  listWarranties(@CurrentUser() user: AuthUser) {
    return this.servicesService.listWarranties(user.companyId!);
  }

  @Post('warranties')
  @RequirePermissions(Permission.WARRANTY_WRITE)
  createWarranty(@CurrentUser() user: AuthUser, @Body() body: CreateWarrantyDto) {
    return this.servicesService.createWarranty(user.companyId!, user.userId, body);
  }

  @Get('invoices')
  @RequirePermissions(Permission.SERVICES_READ)
  listInvoices(@CurrentUser() user: AuthUser) {
    return this.servicesService.listInvoices(user.companyId!);
  }

  @Post('invoices')
  @RequirePermissions(Permission.SERVICE_INVOICE_WRITE)
  createDirectInvoice(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateDirectInvoiceDto,
  ) {
    return this.servicesService.createDirectInvoice(user.companyId!, user.userId, body);
  }

  @Patch('invoices/:id/gst')
  @RequirePermissions(Permission.SERVICE_INVOICE_WRITE)
  updateInvoiceGst(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateInvoiceGstDto,
  ) {
    return this.servicesService.updateInvoiceGst(user.companyId!, user.userId, id, body);
  }

  @Post('invoices/:id/pay')
  @RequirePermissions(Permission.SERVICE_INVOICE_WRITE)
  payInvoice(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: RecordInvoicePaymentDto,
  ) {
    return this.servicesService.recordInvoicePayment(user.companyId!, user.userId, id, body);
  }

  @Post('invoices/:id/cancel')
  @RequirePermissions(Permission.SERVICE_INVOICE_WRITE)
  cancelInvoice(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: CancelInvoiceDto,
  ) {
    return this.servicesService.cancelInvoice(
      user.companyId!,
      user.userId,
      id,
      body.reason || 'Cancelled by Admin',
    );
  }

  @Get('earnings')
  @RequirePermissions(Permission.SERVICES_READ)
  listEarnings(
    @CurrentUser() user: AuthUser,
    @Query('technicianId') technicianId?: string,
  ) {
    return this.servicesService.listTechnicianEarnings(user.companyId!, technicianId);
  }

  @Post('earnings/:id/pay')
  @RequirePermissions(Permission.TECHNICIANS_WRITE)
  payEarning(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: PayTechnicianEarningDto,
  ) {
    return this.servicesService.payTechnicianEarning(user.companyId!, user.userId, id, body);
  }
}
