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
  PaymentMode,
  ProjectPaymentKind,
  ProjectPaymentType,
  SiteExpenseCategory,
} from '@prisma/client';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import type { Response } from 'express';
import { Permission } from '@buildtrack/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  RecordReceiptDto,
  RecordSiteExpenseDto,
  SiteFinancialsService,
} from './site-financials.service';
import { SiteFinancialsPdfService } from './site-financials-pdf.service';

class CreateReceiptBodyDto implements RecordReceiptDto {
  @IsString() paymentDate!: string;
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() serviceBookingId?: string;
  @IsOptional() @IsString() amcContractId?: string;
  @IsString() customerId!: string;
  @IsOptional() @IsEnum(ProjectPaymentKind) paymentKind?: ProjectPaymentKind;
  @IsOptional() @IsEnum(ProjectPaymentType) paymentType?: ProjectPaymentType;
  @IsOptional() @IsEnum(PaymentMode) paymentMode?: PaymentMode;
  @IsNumber() @Min(0.01) amount!: number;
  @IsOptional() @IsNumber() @Min(0) retentionAmount?: number;
  @IsOptional() @IsString() transactionReference?: string;
  @IsOptional() @IsString() bankUpiDetails?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsBoolean() applyToReceivable?: boolean;
  @IsOptional() @IsString() idempotencyKey?: string;
}

class ReverseDto {
  @IsString() reason!: string;
}

class CreateSiteExpenseBodyDto implements RecordSiteExpenseDto {
  @IsString() expenseDate!: string;
  @IsString() projectId!: string;
  @IsOptional() @IsString() siteId?: string;
  @IsEnum(SiteExpenseCategory) category!: SiteExpenseCategory;
  @IsString() vendorOrContractorName!: string;
  @IsString() description!: string;
  @IsNumber() @Min(0.01) amount!: number;
  @IsOptional() @IsEnum(PaymentMode) paymentMode?: PaymentMode;
  @IsOptional() @IsString() referenceNo?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
}

@ApiTags('Site Financials')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('site-financials')
export class SiteFinancialsController {
  constructor(
    private readonly service: SiteFinancialsService,
    private readonly pdfService: SiteFinancialsPdfService,
  ) {}

  @Get('company-overview')
  @RequirePermissions(Permission.SITE_FINANCIALS_READ)
  companyOverview(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('customerId') customerId?: string,
    @Query('managerId') managerId?: string,
    @Query('division') division?: 'ALL' | 'CONSTRUCTION' | 'RENOVATION' | 'HANDYMAN' | 'AMC',
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('sortBy') sortBy?: 'quotation' | 'outstanding' | 'profit',
  ) {
    return this.service.getCompanyOverview(user.companyId!, {
      search,
      status,
      customerId,
      managerId,
      division,
      fromDate,
      toDate,
      sortBy,
    });
  }

  @Get('company-overview/pdf')
  @RequirePermissions(Permission.SITE_FINANCIALS_READ)
  async companyOverviewPdf(
    @CurrentUser() user: AuthUser,
    @Query() query: any,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.pdfService.generateCompanyOverviewPdf(
      user.companyId!,
      query,
    );
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Get('projects/:projectId')
  @RequirePermissions(Permission.SITE_FINANCIALS_READ)
  getProjectSummary(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Query('siteId') siteId?: string,
    @Query('search') search?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('paymentType') paymentType?: ProjectPaymentType,
  ) {
    return this.service.getProjectFinancialSummary(user.companyId!, projectId, siteId, {
      search,
      fromDate,
      toDate,
      paymentType,
    });
  }

  @Get('projects/:projectId/statement-pdf')
  @RequirePermissions(Permission.SITE_FINANCIALS_READ)
  async getStatementPdf(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Query('siteId') siteId: string | undefined,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.pdfService.generateSiteStatementPdf(
      user.companyId!,
      projectId,
      siteId,
    );
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Get('receipts/:id')
  @RequirePermissions(Permission.SITE_FINANCIALS_READ)
  getReceipt(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.getReceiptById(user.companyId!, id);
  }

  @Get('receipts/:id/pdf')
  @RequirePermissions(Permission.SITE_FINANCIALS_READ)
  async getReceiptPdf(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.pdfService.generateReceiptPdf(
      user.companyId!,
      id,
    );
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Post('receipts')
  @RequirePermissions(Permission.SITE_FINANCIALS_WRITE)
  recordReceipt(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateReceiptBodyDto,
  ) {
    return this.service.recordPaymentReceipt(user.companyId!, user, body);
  }

  @Post('receipts/:id/reverse')
  @RequirePermissions(Permission.SITE_FINANCIALS_WRITE)
  reverseReceipt(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: ReverseDto,
  ) {
    return this.service.reversePaymentReceipt(user.companyId!, user, id, body.reason);
  }

  @Post('expenses')
  @RequirePermissions(Permission.SITE_FINANCIALS_WRITE)
  recordExpense(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateSiteExpenseBodyDto,
  ) {
    return this.service.recordSiteExpense(user.companyId!, user, body);
  }

  @Post('expenses/:id/reverse')
  @RequirePermissions(Permission.SITE_FINANCIALS_WRITE)
  reverseExpense(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: ReverseDto,
  ) {
    return this.service.reverseSiteExpense(user.companyId!, user, id, body.reason);
  }
}
