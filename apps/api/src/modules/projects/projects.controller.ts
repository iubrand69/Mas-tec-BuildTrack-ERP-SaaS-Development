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
import { IndustryType, ProjectStatus } from '@prisma/client';
import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { Permission } from '@buildtrack/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ProjectsService } from './projects.service';

class CreateProjectDto {
  @IsString() code!: string;
  @IsString() name!: string;
  @IsOptional() @IsEnum(IndustryType) industryType?: IndustryType;
  @IsOptional() @IsEnum(ProjectStatus) status?: ProjectStatus;
  @IsOptional() @IsInt() @Min(0) @Max(100) progressPercent?: number;
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() clientName?: string;
  @IsOptional() @IsNumber() @Min(0) contractValue?: number;
  @IsOptional() @IsNumber() @Min(0) budgetAmount?: number;
  @IsOptional() @IsString() startDate?: string;
  @IsOptional() @IsString() expectedEndDate?: string;
  @IsOptional() @IsString() description?: string;
}

class UpdateProjectDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsEnum(IndustryType) industryType?: IndustryType;
  @IsOptional() @IsEnum(ProjectStatus) status?: ProjectStatus;
  @IsOptional() @IsInt() @Min(0) @Max(100) progressPercent?: number;
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() clientName?: string;
  @IsOptional() @IsNumber() @Min(0) contractValue?: number;
  @IsOptional() @IsNumber() @Min(0) budgetAmount?: number;
  @IsOptional() @IsString() startDate?: string;
  @IsOptional() @IsString() expectedEndDate?: string;
  @IsOptional() @IsString() description?: string;
}

class CreateSiteDto {
  @IsString() projectId!: string;
  @IsString() code!: string;
  @IsString() name!: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() stateCode?: string;
  @IsOptional() @IsString() siteManagerId?: string;
}

class UpdateSiteDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() stateCode?: string;
  @IsOptional() @IsString() siteManagerId?: string;
}

@ApiTags('Projects & Sites')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller()
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get('dashboard')
  @RequirePermissions(Permission.PROJECTS_READ)
  dashboard(@CurrentUser() user: AuthUser) {
    return this.projectsService.getDashboardSummary(user.companyId!);
  }

  @Get('projects')
  @RequirePermissions(Permission.PROJECTS_READ)
  listProjects(@CurrentUser() user: AuthUser) {
    return this.projectsService.listProjects(user.companyId!);
  }

  @Post('projects')
  @RequirePermissions(Permission.PROJECTS_WRITE)
  createProject(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateProjectDto,
  ) {
    return this.projectsService.createProject(user.companyId!, user.userId, body);
  }

  @Patch('projects/:id')
  @RequirePermissions(Permission.PROJECTS_WRITE)
  updateProject(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateProjectDto,
  ) {
    return this.projectsService.updateProject(user.companyId!, user.userId, id, body);
  }

  @Get('sites')
  @RequirePermissions(Permission.SITES_READ)
  listSites(
    @CurrentUser() user: AuthUser,
    @Query('projectId') projectId?: string,
  ) {
    return this.projectsService.listSites(user.companyId!, projectId);
  }

  @Post('sites')
  @RequirePermissions(Permission.SITES_WRITE)
  createSite(@CurrentUser() user: AuthUser, @Body() body: CreateSiteDto) {
    return this.projectsService.createSite(user.companyId!, user.userId, body);
  }

  @Patch('sites/:id')
  @RequirePermissions(Permission.SITES_WRITE)
  updateSite(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateSiteDto,
  ) {
    return this.projectsService.updateSite(user.companyId!, user.userId, id, body);
  }
}
