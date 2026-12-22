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
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { Permission } from '@buildtrack/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { MailService } from '../../common/mail/mail.service';
import { CompanyService } from './company.service';

class UpdateCompanySettingsDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() legalName?: string;
  @IsOptional() @IsString() gstin?: string;
  @IsOptional() @IsString() pan?: string;
  @IsOptional() @IsString() stateCode?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() logoUrl?: string;
  @IsOptional() @IsString() bankName?: string;
  @IsOptional() @IsString() bankAccountNo?: string;
  @IsOptional() @IsString() bankIfsc?: string;
  @IsOptional() @IsString() upiId?: string;
  @IsOptional() @IsString() invoicePrefix?: string;
  @IsOptional() @IsString() quotationPrefix?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(28) defaultGstRate?: number;
  @IsOptional() @IsString() defaultQuotationTerms?: string;
  @IsOptional() @IsInt() @Min(1) @Max(12) financialYearStartMonth?: number;
}

class CreateCompanyUserDto {
  @IsEmail() email!: string;
  @IsString() fullName!: string;
  @IsOptional() @IsString() phone?: string;
  @IsString() @MinLength(6) password!: string;
  @IsString() roleId!: string;
}

class UpdateCompanyUserDto {
  @IsOptional() @IsString() roleId?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

class CreateRoleDto {
  @IsString() name!: string;
  @IsOptional() @IsString() description?: string;
  @IsArray() @IsString({ each: true }) permissions!: string[];
}

class UpdateRolePermissionsDto {
  @IsArray() @IsString({ each: true }) permissions!: string[];
}

class AdminResetUserPasswordDto {
  @IsIn(['generate', 'manual'])
  mode!: 'generate' | 'manual';

  @IsOptional()
  @IsString()
  newPassword?: string;

  @IsOptional()
  @IsBoolean()
  requireChangeOnLogin?: boolean;
}

class SendTestEmailDto {
  @IsEmail()
  to!: string;
}

@ApiTags('Company, Users & RBAC')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('company')
export class CompanyController {
  constructor(
    private readonly companyService: CompanyService,
    private readonly mailService: MailService,
  ) {}

  @Get('settings')
  @RequirePermissions(Permission.COMPANY_SETTINGS_READ)
  getSettings(@CurrentUser() user: AuthUser) {
    return this.companyService.getSettings(user.companyId!);
  }

  @Patch('settings')
  @RequirePermissions(Permission.COMPANY_SETTINGS_WRITE)
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Body() body: UpdateCompanySettingsDto,
  ) {
    return this.companyService.updateSettings(user.companyId!, user.userId, body);
  }

  @Get('users')
  @RequirePermissions(Permission.USERS_READ)
  listUsers(@CurrentUser() user: AuthUser) {
    return this.companyService.listUsers(user.companyId!);
  }

  @Post('users')
  @RequirePermissions(Permission.USERS_MANAGE)
  createUser(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateCompanyUserDto,
  ) {
    return this.companyService.createUser(user.companyId!, user.userId, body);
  }

  @Patch('users/:id')
  @RequirePermissions(Permission.USERS_MANAGE)
  updateUser(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateCompanyUserDto,
  ) {
    return this.companyService.updateUserRoleOrStatus(
      user.companyId!,
      user.userId,
      id,
      body,
    );
  }

  @Post('users/:id/reset-password')
  @RequirePermissions(Permission.USERS_MANAGE)
  resetUserPassword(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: AdminResetUserPasswordDto,
  ) {
    return this.companyService.resetTeamMemberPassword(
      user.companyId,
      user.userId,
      user.isSuperAdmin,
      id,
      body,
    );
  }

  @Get('roles')
  @RequirePermissions(Permission.USERS_READ)
  listRoles(@CurrentUser() user: AuthUser) {
    return this.companyService.listRoles(user.companyId!);
  }

  @Post('roles')
  @RequirePermissions(Permission.ROLES_MANAGE)
  createRole(@CurrentUser() user: AuthUser, @Body() body: CreateRoleDto) {
    return this.companyService.createRole(user.companyId!, user.userId, body);
  }

  @Patch('roles/:id/permissions')
  @RequirePermissions(Permission.ROLES_MANAGE)
  updateRolePermissions(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateRolePermissionsDto,
  ) {
    return this.companyService.updateRolePermissions(
      user.companyId!,
      user.userId,
      id,
      body.permissions,
    );
  }

  @Get('audit-logs')
  @RequirePermissions(Permission.AUDIT_READ)
  listAuditLogs(@CurrentUser() user: AuthUser) {
    return this.companyService.listAuditLogs(user.companyId!);
  }

  @Get('smtp/diagnostics')
  @RequirePermissions(Permission.USERS_MANAGE)
  getSmtpDiagnostics() {
    return this.mailService.getDiagnostics();
  }

  @Post('smtp/verify')
  @RequirePermissions(Permission.USERS_MANAGE)
  verifySmtpConnection() {
    return this.mailService.verifyConnection();
  }

  @Post('smtp/test-email')
  @RequirePermissions(Permission.USERS_MANAGE)
  sendSmtpTestEmail(@Body() body: SendTestEmailDto) {
    return this.mailService.sendTestEmail(body.to.trim());
  }

  @Get('subscription')
  @RequirePermissions(Permission.COMPANY_SETTINGS_READ)
  getSubscriptionOverview(@CurrentUser() user: AuthUser) {
    return this.companyService.getSubscriptionOverview(user.companyId!);
  }

  @Post('subscription/renew')
  @RequirePermissions(Permission.COMPANY_SETTINGS_WRITE)
  requestSubscriptionRenewal(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      planId: string;
      billingCycle: 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL';
      notes?: string;
    },
  ) {
    return this.companyService.requestSubscriptionRenewalOrChange(
      user.companyId!,
      user.userId,
      body,
    );
  }

  @Post('payments/submit')
  @RequirePermissions(Permission.COMPANY_SETTINGS_WRITE)
  submitPaymentProof(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      subscriptionId: string;
      amount: number;
      paymentMethod: string;
      referenceNo: string;
      proofFileName?: string;
      notes?: string;
    },
  ) {
    return this.companyService.submitPaymentProof(user.companyId!, user.userId, body);
  }

  @Get('support')
  @RequirePermissions(Permission.COMPANY_SETTINGS_READ)
  listCompanySupport(@CurrentUser() user: AuthUser) {
    return this.companyService.listCompanySupport(user.companyId!);
  }

  @Post('support')
  @RequirePermissions(Permission.COMPANY_SETTINGS_READ)
  createCompanySupport(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      category?: string;
      subject: string;
      description: string;
      priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
    },
  ) {
    return this.companyService.createCompanySupport(user.companyId!, user.userId, body);
  }

  @Patch('notifications/:id/read')
  @RequirePermissions(Permission.COMPANY_SETTINGS_READ)
  markCompanyNotificationRead(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.companyService.markCompanyNotificationRead(user.companyId!, id);
  }
}
