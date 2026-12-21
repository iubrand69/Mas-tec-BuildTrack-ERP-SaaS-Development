import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CompanyStatus } from '@prisma/client';
import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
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

  @IsNumber()
  @Min(1)
  maxUsers!: number;

  @IsNumber()
  @Min(1)
  maxProjects!: number;
}

class UpdateCompanySaasDto {
  @IsEnum(CompanyStatus)
  status!: CompanyStatus;

  @IsOptional()
  @IsString()
  planId?: string;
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

  @Get('plans')
  plans() {
    return this.saasService.listPlans();
  }

  @Post('plans')
  createPlan(@CurrentUser() user: AuthUser, @Body() body: CreatePlanDto) {
    return this.saasService.createPlan(user.userId, body);
  }

  @Patch('companies/:id')
  updateCompany(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateCompanySaasDto,
  ) {
    return this.saasService.updateCompanyStatus(user.userId, id, body.status, body.planId);
  }
}
