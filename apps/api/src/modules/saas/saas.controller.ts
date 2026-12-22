import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  BillingCycle,
  CompanyStatus,
  SaasPaymentStatus,
  SubscriptionStatus,
  SupportPriority,
  SupportRequestStatus,
} from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequireSuperAdmin } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { SaasService } from './saas.service';

class CreatePlanDto {
  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsNumber()
  @Min(0)
  monthlyPrice!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  quarterlyPrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  halfYearlyPrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  annualPrice?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  trialDays?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  storageLimitMb?: number;

  @IsNumber()
  @Min(1)
  maxUsers!: number;

  @IsNumber()
  @Min(1)
  maxProjects!: number;

  @IsOptional()
  @IsObject()
  features?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  requiresApproval?: boolean;

  @IsOptional()
  @IsBoolean()
  requiresPayment?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

class UpdatePlanDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsNumber() @Min(0) monthlyPrice?: number;
  @IsOptional() @IsNumber() @Min(0) quarterlyPrice?: number;
  @IsOptional() @IsNumber() @Min(0) halfYearlyPrice?: number;
  @IsOptional() @IsNumber() @Min(0) annualPrice?: number;
  @IsOptional() @IsInt() @Min(0) trialDays?: number;
  @IsOptional() @IsInt() @Min(100) storageLimitMb?: number;
  @IsOptional() @IsNumber() @Min(1) maxUsers?: number;
  @IsOptional() @IsNumber() @Min(1) maxProjects?: number;
  @IsOptional() @IsObject() features?: Record<string, unknown>;
  @IsOptional() @IsBoolean() requiresApproval?: boolean;
  @IsOptional() @IsBoolean() requiresPayment?: boolean;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

class UpdateCompanySaasDto {
  @IsEnum(CompanyStatus)
  status!: CompanyStatus;

  @IsOptional()
  @IsString()
  planId?: string;
}

class UpdateSaasUserDto {
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsBoolean() isSuperAdmin?: boolean;
}

class CreateSubscriptionDto {
  @IsString()
  companyId!: string;

  @IsString()
  planId!: string;

  @IsEnum(BillingCycle)
  billingCycle!: BillingCycle;

  @IsOptional() @IsInt() @Min(0) trialDays?: number;
  @IsOptional() @IsInt() @Min(100) storageLimitMb?: number;
  @IsOptional() @IsObject() featureOverrides?: Record<string, unknown>;
  @IsOptional() @IsBoolean() approvalRequired?: boolean;
  @IsOptional() @IsBoolean() paymentRequired?: boolean;
  @IsOptional() @IsString() notes?: string;
}

class UpdateSubscriptionDto {
  @IsOptional() @IsEnum(SubscriptionStatus) status?: SubscriptionStatus;
  @IsOptional() @IsEnum(BillingCycle) billingCycle?: BillingCycle;
  @IsOptional() @IsInt() @Min(0) trialDays?: number;
  @IsOptional() @IsInt() @Min(100) storageLimitMb?: number;
  @IsOptional() @IsObject() featureOverrides?: Record<string, unknown>;
  @IsOptional() @IsString() notes?: string;
}

class CreateSaasPaymentDto {
  @IsString()
  subscriptionId!: string;

  @IsNumber()
  @Min(0)
  amount!: number;

  @IsOptional() @IsEnum(BillingCycle) billingCycle?: BillingCycle;
  @IsOptional() @IsString() paymentMethod?: string;
  @IsOptional() @IsString() referenceNo?: string;
  @IsOptional() @IsEnum(SaasPaymentStatus) status?: SaasPaymentStatus;
  @IsOptional() @IsString() notes?: string;
}

class UpdateSaasPaymentDto {
  @IsEnum(SaasPaymentStatus)
  status!: SaasPaymentStatus;

  @IsOptional() @IsString() notes?: string;
}

class CreateSupportRequestDto {
  @IsString() companyId!: string;
  @IsString() subject!: string;
  @IsString() description!: string;
  @IsOptional() @IsEnum(SupportPriority) priority?: SupportPriority;
}

class UpdateSupportRequestDto {
  @IsOptional() @IsEnum(SupportRequestStatus) status?: SupportRequestStatus;
  @IsOptional() @IsEnum(SupportPriority) priority?: SupportPriority;
  @IsOptional() @IsString() adminNotes?: string;
}

@ApiTags('SaaS Platform Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequireSuperAdmin()
@Controller('saas')
export class SaasController {
  constructor(private readonly saasService: SaasService) {}

  @Get('overview')
  overview() {
    return this.saasService.getPlatformOverview();
  }

  @Get('dashboard')
  dashboard() {
    return this.saasService.getPlatformOverview();
  }

  @Get('companies')
  listCompanies(
    @Query('status') status?: CompanyStatus,
    @Query('search') search?: string,
  ) {
    return this.saasService.listCompanies(status, search);
  }

  @Post('companies/:id/approve')
  approveCompany(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: {
      planId?: string;
      billingCycle?: BillingCycle;
      activateTrial?: boolean;
      trialDays?: number;
    },
  ) {
    return this.saasService.approveCompany(user.userId, id, body);
  }

  @Post('companies/:id/reject')
  rejectCompany(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { reason: string },
  ) {
    return this.saasService.rejectCompany(user.userId, id, body.reason);
  }

  @Post('companies/:id/suspend')
  suspendCompany(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { reason: string },
  ) {
    return this.saasService.suspendCompany(user.userId, id, body.reason);
  }

  @Post('companies/:id/reactivate')
  reactivateCompany(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.saasService.reactivateCompany(user.userId, id);
  }

  @Get('users')
  listUsers(@Query('search') search?: string) {
    return this.saasService.listUsers(search);
  }

  @Patch('users/:id')
  updateUser(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateSaasUserDto,
  ) {
    return this.saasService.updateUser(user.userId, id, body);
  }

  @Get('plans')
  plans() {
    return this.saasService.listPlans();
  }

  @Post('plans')
  createPlan(@CurrentUser() user: AuthUser, @Body() body: CreatePlanDto) {
    return this.saasService.createPlan(user.userId, body);
  }

  @Patch('plans/:id')
  updatePlan(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdatePlanDto,
  ) {
    return this.saasService.updatePlan(user.userId, id, body);
  }

  @Patch('companies/:id')
  updateCompany(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateCompanySaasDto,
  ) {
    return this.saasService.updateCompanyStatus(user.userId, id, body.status, body.planId);
  }

  @Get('subscriptions')
  listSubscriptions(
    @Query('status') status?: SubscriptionStatus,
    @Query('billingCycle') billingCycle?: BillingCycle,
  ) {
    return this.saasService.listSubscriptions(status, billingCycle);
  }

  @Post('subscriptions')
  createSubscription(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateSubscriptionDto,
  ) {
    return this.saasService.createSubscription(user.userId, body);
  }

  @Post('subscriptions/:id/approve')
  approveSubscription(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.saasService.approveSubscription(user.userId, id);
  }

  @Patch('subscriptions/:id')
  updateSubscription(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateSubscriptionDto,
  ) {
    return this.saasService.updateSubscription(user.userId, id, body);
  }

  @Get('payments')
  listPayments(@Query('status') status?: SaasPaymentStatus) {
    return this.saasService.listPayments(status);
  }

  @Post('payments')
  createPayment(@CurrentUser() user: AuthUser, @Body() body: CreateSaasPaymentDto) {
    return this.saasService.createPayment(user.userId, body);
  }

  @Patch('payments/:id')
  updatePaymentStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateSaasPaymentDto,
  ) {
    return this.saasService.updatePaymentStatus(user.userId, id, body.status, body.notes);
  }

  @Get('support')
  listSupportRequests(@Query('status') status?: SupportRequestStatus) {
    return this.saasService.listSupportRequests(status);
  }

  @Post('support')
  createSupportRequest(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateSupportRequestDto,
  ) {
    return this.saasService.createSupportRequest(user.userId, body);
  }

  @Patch('support/:id')
  updateSupportRequest(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateSupportRequestDto,
  ) {
    return this.saasService.updateSupportRequest(user.userId, id, body);
  }

  @Post('plans/:id/duplicate')
  duplicatePlan(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.saasService.duplicatePlan(user.userId, id);
  }

  @Post('plans/:id/archive')
  archivePlan(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.saasService.archivePlan(user.userId, id);
  }

  @Get('audit-logs')
  listAuditLogs(
    @Query('companyId') companyId?: string,
    @Query('limit') limit?: string,
  ) {
    return this.saasService.listAuditLogs(companyId, limit ? Number(limit) : 100);
  }

  @Post('subscriptions/:id/activate')
  activateSubscription(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.saasService.updateSubscription(user.userId, id, { status: 'ACTIVE' });
  }

  @Post('subscriptions/:id/cancel')
  cancelSubscription(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { notes?: string },
  ) {
    return this.saasService.updateSubscription(user.userId, id, {
      status: 'CANCELLED',
      notes: body?.notes,
    });
  }

  @Post('subscriptions/expire-due')
  expireDueSubscriptions(@CurrentUser() user: AuthUser) {
    return this.saasService.expireDueSubscriptions(user.userId);
  }

  @Post('payments/:id/verify')
  verifyPayment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { notes?: string },
  ) {
    return this.saasService.verifyPayment(user.userId, id, body?.notes);
  }

  @Post('payments/:id/reject')
  rejectPayment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { reason: string },
  ) {
    return this.saasService.rejectPayment(user.userId, id, body.reason);
  }

  @Get('notifications')
  listNotifications() {
    return this.saasService.listNotifications('SAAS_ADMIN');
  }

  @Patch('notifications/:id/read')
  markNotificationRead(@Param('id') id: string) {
    return this.saasService.markNotificationRead(id);
  }
}
