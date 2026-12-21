import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IndustryType, RenovationScopeStatus } from '@prisma/client';
import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Permission } from '@buildtrack/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RenovationService } from './renovation.service';

class CreateRenovationDto {
  @IsString() code!: string;
  @IsString() name!: string;
  @IsString() customerId!: string;
  @IsOptional() @IsEnum(IndustryType) industryType?: IndustryType;
  @IsOptional() @IsNumber() @Min(0) contractValue?: number;
  @IsOptional() @IsNumber() @Min(0) budgetAmount?: number;
  @IsOptional() @IsString() siteAddress?: string;
  @IsOptional() @IsString() siteCity?: string;
  @IsOptional() @IsString() description?: string;
}

class AddRenovationScopeDto {
  @IsOptional() @IsString() siteId?: string;
  @IsString() areaZone!: string;
  @IsString() workCategory!: string;
  @IsString() description!: string;
  @IsOptional() @IsString() uom?: string;
  @IsNumber() @Min(0.001) estimatedQty!: number;
  @IsNumber() @Min(0) estimatedRate!: number;
}

class UpdateScopeStatusDto {
  @IsEnum(RenovationScopeStatus) status!: RenovationScopeStatus;
}

class IssueRenovationInvoiceDto {
  @IsNumber() @Min(1) amount!: number;
  @IsOptional() @IsNumber() @Min(0) gstRate?: number;
  @IsString() invoiceDate!: string;
  @IsOptional() @IsString() notes?: string;
}

@ApiTags('Renovation Projects')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('renovation')
export class RenovationController {
  constructor(private readonly renovationService: RenovationService) {}

  @Get('projects')
  @RequirePermissions(Permission.RENOVATION_READ)
  listProjects(@CurrentUser() user: AuthUser) {
    return this.renovationService.listRenovationProjects(user.companyId!);
  }

  @Post('projects')
  @RequirePermissions(Permission.RENOVATION_WRITE)
  createProject(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateRenovationDto,
  ) {
    return this.renovationService.createRenovationProject(
      user.companyId!,
      user.userId,
      body,
    );
  }

  @Post('projects/:projectId/scopes')
  @RequirePermissions(Permission.RENOVATION_WRITE)
  addScope(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() body: AddRenovationScopeDto,
  ) {
    return this.renovationService.addScopeItem(
      user.companyId!,
      user.userId,
      projectId,
      body,
    );
  }

  @Patch('scopes/:scopeId')
  @RequirePermissions(Permission.RENOVATION_WRITE)
  updateScope(
    @CurrentUser() user: AuthUser,
    @Param('scopeId') scopeId: string,
    @Body() body: UpdateScopeStatusDto,
  ) {
    return this.renovationService.updateScopeStatus(
      user.companyId!,
      user.userId,
      scopeId,
      body.status,
    );
  }

  @Post('projects/:projectId/invoice')
  @RequirePermissions(Permission.SERVICE_INVOICE_WRITE)
  issueInvoice(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() body: IssueRenovationInvoiceDto,
  ) {
    return this.renovationService.issueRenovationInvoice(
      user.companyId!,
      user.userId,
      projectId,
      body,
    );
  }
}
