import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  BusinessDivision,
  DiscountType,
  QuotationDocMode,
  QuotationLifecycleStatus,
  QuotationPricingFormat,
  TaxMode,
} from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';
import type { Response } from 'express';
import { Permission } from '@buildtrack/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { QuotationsService, SaveQuotationDto } from './quotations.service';
import { QuotationPdfService } from './quotation-pdf.service';

class UpsertQuotationBodyDto implements SaveQuotationDto {
  @IsOptional() @IsEnum(QuotationDocMode) docMode?: QuotationDocMode;
  @IsEnum(BusinessDivision) division!: BusinessDivision;
  @IsString() quotationDate!: string;
  @IsOptional() @IsString() validUntil?: string;
  @IsOptional() @IsString() referenceNumber?: string;
  @IsOptional() @IsString() salespersonId?: string;
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsObject() newCustomer?: any;
  @IsString() projectName!: string;
  @IsOptional() @IsString() projectLocation?: string;
  @IsOptional() @IsString() customerReference?: string;
  @IsOptional() @IsString() subject?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() currency?: string;
  @IsOptional() @IsEnum(QuotationPricingFormat) pricingFormat?: QuotationPricingFormat;
  @IsOptional() @IsBoolean() isTurnkeyPackage?: boolean;
  @IsOptional() @IsObject() turnkeyPackage?: Record<string, any>;
  @IsOptional() @IsString() materialSpecScheduleId?: string;
  @IsOptional() @IsObject() divisionDetails?: Record<string, any>;
  @IsOptional() @IsEnum(TaxMode) taxMode?: TaxMode;
  @IsOptional() @IsNumber() gstRate?: number;
  @IsOptional() @IsBoolean() roundOffEnabled?: boolean;
  @IsOptional() @IsEnum(DiscountType) overallDiscountType?: DiscountType;
  @IsOptional() @IsNumber() overallDiscountValue?: number;
  @IsOptional() @IsNumber() transportationCost?: number;
  @IsOptional() @IsNumber() otherCharges?: number;
  @IsOptional() @IsNumber() advancePercent?: number;
  @IsOptional() @IsNumber() advanceAmountOverride?: number | null;
  @IsOptional() @IsArray() paymentSchedule?: any[];
  @IsOptional() @IsNumber() internalTransportCost?: number;
  @IsOptional() @IsNumber() overheadCost?: number;
  @IsOptional() @IsNumber() contingencyCost?: number;
  @IsOptional() @IsObject() scopeSections?: Record<string, string>;
  @IsOptional() @IsArray() customClauses?: Array<{ title: string; content: string }>;
  @IsOptional() @IsString() followUpDate?: string;
  @IsOptional() @IsString() followUpNotes?: string;
  @IsOptional() @IsArray() sections?: any[];
  @IsArray() items!: any[];
}

class TransitionQuotationDto {
  @IsString()
  action!:
    | 'SUBMIT_REVIEW'
    | 'APPROVE_INTERNAL'
    | 'MARK_SENT'
    | 'MARK_EXPIRED'
    | 'SCHEDULE_FOLLOWUP';
  @IsOptional() @IsString() followUpDate?: string;
  @IsOptional() @IsString() followUpNotes?: string;
}

class CreateRevisionDto {
  @IsString() revisionReason!: string;
  @IsOptional() @IsArray() revisedItems?: any[];
  @IsOptional() @IsObject() updatePayload?: any;
}

class DecisionDto {
  @IsString() decision!: 'ACCEPTED' | 'REJECTED' | 'UNDER_NEGOTIATION';
  @IsString() customerName!: string;
  @IsOptional() @IsString() customerEmail?: string;
  @IsOptional() @IsString() comments?: string;
  @IsOptional() @IsString() signatureData?: string;
  @IsOptional() @IsString() followUpDate?: string;
  @IsOptional() @IsString() followUpNotes?: string;
}

class AddAttachmentDto {
  @IsString() category!: string;
  @IsString() title!: string;
  @IsString() fileName!: string;
  @IsString() mimeType!: string;
  @IsString() fileDataUrl!: string;
  @IsOptional() @IsBoolean() includeInPdf?: boolean;
}

class ToggleAttachmentPdfDto {
  @IsBoolean() includeInPdf!: boolean;
}

class LogShareDto {
  @IsString() channel!: 'EMAIL' | 'WHATSAPP' | 'APPROVAL_LINK' | 'PDF_DOWNLOAD' | 'PRINT';
  @IsOptional() @IsString() details?: string;
}

class CreateTemplateDto {
  @IsString() name!: string;
  @IsEnum(BusinessDivision) division!: BusinessDivision;
  @IsOptional() @IsString() templateType?: string;
  @IsOptional() @IsString() category?: string;
  @IsObject() payload!: any;
}

class CreateCompanyTermDto {
  @IsOptional() @IsString() templateName?: string;
  @IsString() sectionKey!: string;
  @IsString() title!: string;
  @IsString() content!: string;
  @IsOptional() @IsNumber() sortOrder?: number;
}

@ApiTags('Estimation & Quotations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('quotations')
export class QuotationsController {
  constructor(
    private readonly quotationsService: QuotationsService,
    private readonly pdfService: QuotationPdfService,
  ) {}

  @Get('dashboard')
  @RequirePermissions(Permission.QUOTATIONS_READ)
  getDashboard(@CurrentUser() user: AuthUser) {
    return this.quotationsService.getDashboard(user.companyId!, user);
  }

  @Get('imports/sources')
  @RequirePermissions(Permission.QUOTATIONS_READ)
  getImportSources(@CurrentUser() user: AuthUser) {
    return this.quotationsService.getImportSources(user.companyId!);
  }

  @Get('templates')
  @RequirePermissions(Permission.QUOTATIONS_READ)
  listTemplates(
    @CurrentUser() user: AuthUser,
    @Query('division') division?: BusinessDivision,
  ) {
    return this.quotationsService.listTemplates(user.companyId!, division);
  }

  @Post('templates')
  @RequirePermissions(Permission.QUOTATIONS_TEMPLATES_WRITE)
  createTemplate(@CurrentUser() user: AuthUser, @Body() body: CreateTemplateDto) {
    return this.quotationsService.createTemplate(user.companyId!, user.userId, body);
  }

  @Delete('templates/:id')
  @RequirePermissions(Permission.QUOTATIONS_TEMPLATES_WRITE)
  deleteTemplate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.quotationsService.deleteTemplate(user.companyId!, id);
  }

  @Get('terms')
  @RequirePermissions(Permission.QUOTATIONS_READ)
  listTerms(@CurrentUser() user: AuthUser) {
    return this.quotationsService.listCompanyTerms(user.companyId!);
  }

  @Post('terms')
  @RequirePermissions(Permission.QUOTATIONS_TEMPLATES_WRITE)
  createTerm(@CurrentUser() user: AuthUser, @Body() body: CreateCompanyTermDto) {
    return this.quotationsService.createCompanyTerm(user.companyId!, body);
  }

  @Delete('terms/:id')
  @RequirePermissions(Permission.QUOTATIONS_TEMPLATES_WRITE)
  deleteTerm(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.quotationsService.deleteCompanyTerm(user.companyId!, id);
  }

  @Get()
  @RequirePermissions(Permission.QUOTATIONS_READ)
  list(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: QuotationLifecycleStatus,
    @Query('division') division?: BusinessDivision,
    @Query('docMode') docMode?: QuotationDocMode,
    @Query('revisedOnly') revisedOnly?: string,
    @Query('search') search?: string,
  ) {
    return this.quotationsService.listQuotations(user.companyId!, user, {
      status,
      division,
      docMode,
      revisedOnly: revisedOnly === 'true',
      search,
    });
  }

  @Post()
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  create(@CurrentUser() user: AuthUser, @Body() body: UpsertQuotationBodyDto) {
    return this.quotationsService.createQuotation(user.companyId!, user, body);
  }

  @Get(':id')
  @RequirePermissions(Permission.QUOTATIONS_READ)
  getOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.quotationsService.getQuotationById(user.companyId!, user, id);
  }

  @Patch(':id')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpsertQuotationBodyDto,
  ) {
    return this.quotationsService.updateQuotation(user.companyId!, user, id, body);
  }

  @Post(':id/promote')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  promote(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.quotationsService.promoteEstimateToQuotation(user.companyId!, user, id);
  }

  @Post(':id/transition')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  transition(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: TransitionQuotationDto,
  ) {
    return this.quotationsService.transitionStatus(user.companyId!, user, id, body);
  }

  @Post(':id/revise')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  revise(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: CreateRevisionDto,
  ) {
    return this.quotationsService.createRevision(user.companyId!, user, id, body);
  }

  @Post(':id/decide')
  @RequirePermissions(Permission.QUOTATIONS_READ)
  decide(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: DecisionDto,
  ) {
    return this.quotationsService.recordDecision(user.companyId!, id, {
      ...body,
      actorUserId: user.userId,
    });
  }

  @Post(':id/convert')
  @RequirePermissions(Permission.QUOTATIONS_CONVERT)
  convert(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.quotationsService.convertToProjectOrJob(user.companyId!, user, id);
  }

  @Post(':id/attachments')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  addAttachment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: AddAttachmentDto,
  ) {
    return this.quotationsService.addAttachment(user.companyId!, user, id, body);
  }

  @Patch(':id/attachments/:attId')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  toggleAttachment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('attId') attId: string,
    @Body() body: ToggleAttachmentPdfDto,
  ) {
    return this.quotationsService.toggleAttachmentPdf(
      user.companyId!,
      id,
      attId,
      body.includeInPdf,
    );
  }

  @Delete(':id/attachments/:attId')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  deleteAttachment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('attId') attId: string,
  ) {
    return this.quotationsService.deleteAttachment(user.companyId!, id, attId);
  }

  @Post(':id/share-log')
  @RequirePermissions(Permission.QUOTATIONS_READ)
  logShare(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: LogShareDto,
  ) {
    return this.quotationsService.logShareActivity(
      user.companyId!,
      user,
      id,
      body.channel,
      body.details,
    );
  }

  @Get(':id/pdf')
  @RequirePermissions(Permission.DOCUMENTS_PRINT_DOWNLOAD)
  async downloadPdf(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('format') format: QuotationPricingFormat | undefined,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.pdfService.generatePdf(
      user.companyId!,
      user,
      id,
      format,
    );
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }
}
