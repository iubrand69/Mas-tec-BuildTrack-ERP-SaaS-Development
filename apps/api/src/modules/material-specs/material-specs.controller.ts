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
import type { Response } from 'express';
import { Permission } from '@buildtrack/shared';
import { IsArray, IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { MaterialSpecsService } from './material-specs.service';
import { MaterialSpecsPdfService } from './material-specs-pdf.service';

class UpsertCatalogDto {
  @IsString() stageCode!: string;
  @IsOptional() @IsString() stageTitle?: string;
  @IsOptional() @IsString() materialCategory?: string;
  @IsString() materialName!: string;
  @IsString() brandName!: string;
  @IsOptional() @IsString() productSeries?: string;
  @IsOptional() @IsString() modelNumber?: string;
  @IsOptional() @IsString() grade?: string;
  @IsOptional() @IsString() size?: string;
  @IsOptional() @IsString() thickness?: string;
  @IsOptional() @IsString() specification?: string;
  @IsOptional() @IsString() colour?: string;
  @IsOptional() @IsString() finish?: string;
  @IsOptional() @IsString() quality?: string;
  @IsOptional() @IsString() imageUrl?: string;
  @IsOptional() @IsString() datasheetUrl?: string;
  @IsOptional() @IsString() warrantyInfo?: string;
  @IsOptional() @IsString() manufacturerDetails?: string;
  @IsOptional() @IsString() materialId?: string;
}

class CreateScheduleDto {
  @IsString() title!: string;
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() clientName?: string;
  @IsOptional() @IsString() siteAddress?: string;
  @IsOptional() @IsString() projectOverview?: string;
  @IsOptional() @IsString() contractorSignedBy?: string;
  @IsOptional() @IsArray() items?: any[];
}

class UpdateScheduleDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() clientName?: string;
  @IsOptional() @IsString() siteAddress?: string;
  @IsOptional() @IsString() projectOverview?: string;
  @IsOptional() @IsString() contractorSignedBy?: string;
  @IsOptional() @IsString() changeReason?: string;
  @IsOptional() @IsArray() items?: any[];
}

class ClientDecisionDto {
  @IsString() decision!: 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED';
  @IsOptional() @IsString() clientComments?: string;
  @IsOptional() @IsString() clientSignedBy?: string;
  @IsOptional() @IsArray() approvedItemIds?: string[];
  @IsOptional() @IsArray() rejectedItemIds?: string[];
}

@ApiTags('Client Material Selection & Specification Builder')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('material-specs')
export class MaterialSpecsController {
  constructor(
    private readonly service: MaterialSpecsService,
    private readonly pdfService: MaterialSpecsPdfService,
  ) {}

  @Get('meta')
  @RequirePermissions(Permission.MATERIALS_READ)
  getMeta(@CurrentUser() user: AuthUser) {
    return this.service.getMeta(user.companyId!);
  }

  @Get('dashboard')
  @RequirePermissions(Permission.MATERIALS_READ)
  getDashboard(@CurrentUser() user: AuthUser) {
    return this.service.getDashboard(user.companyId!);
  }

  // Reusable Brand Catalogue
  @Get('catalog')
  @RequirePermissions(Permission.MATERIALS_READ)
  listCatalog(
    @CurrentUser() user: AuthUser,
    @Query('stageCode') stageCode?: string,
    @Query('search') search?: string,
  ) {
    return this.service.listCatalog(user.companyId!, { stageCode, search });
  }

  @Post('catalog')
  @RequirePermissions(Permission.MATERIALS_WRITE)
  createCatalogItem(@CurrentUser() user: AuthUser, @Body() body: UpsertCatalogDto) {
    return this.service.createCatalogItem(user.companyId!, user.userId, body);
  }

  @Patch('catalog/:id')
  @RequirePermissions(Permission.MATERIALS_WRITE)
  updateCatalogItem(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: Partial<UpsertCatalogDto>,
  ) {
    return this.service.updateCatalogItem(user.companyId!, user.userId, id, body);
  }

  @Delete('catalog/:id')
  @RequirePermissions(Permission.MATERIALS_WRITE)
  deleteCatalogItem(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.deleteCatalogItem(user.companyId!, user.userId, id);
  }

  // Client Material Specification Schedules
  @Get('schedules')
  @RequirePermissions(Permission.MATERIALS_READ)
  listSchedules(
    @CurrentUser() user: AuthUser,
    @Query('projectId') projectId?: string,
    @Query('customerId') customerId?: string,
    @Query('status') status?: string,
  ) {
    return this.service.listSchedules(user.companyId!, { projectId, customerId, status });
  }

  @Get('schedules/:id')
  @RequirePermissions(Permission.MATERIALS_READ)
  getSchedule(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.getSchedule(user.companyId!, id);
  }

  @Post('schedules')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  createSchedule(@CurrentUser() user: AuthUser, @Body() body: CreateScheduleDto) {
    return this.service.createSchedule(user.companyId!, user.userId, body);
  }

  @Patch('schedules/:id')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  updateSchedule(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateScheduleDto,
  ) {
    return this.service.updateSchedule(user.companyId!, user.userId, id, body);
  }

  @Post('schedules/:id/submit')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  submitForApproval(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.submitForApproval(user.companyId!, user.userId, id);
  }

  @Post('schedules/:id/client-decision')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  recordClientDecision(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: ClientDecisionDto,
  ) {
    return this.service.recordClientDecision(user.companyId!, user.userId, id, body);
  }

  @Delete('schedules/:id')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  deleteSchedule(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.deleteSchedule(user.companyId!, user.userId, id);
  }

  @Get('schedules/:id/stock-boq-check')
  @RequirePermissions(Permission.INVENTORY_READ)
  checkStockAndBoq(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.checkStockAndBoq(user.companyId!, id);
  }

  @Get('schedules/:id/pdf')
  @RequirePermissions(Permission.MATERIALS_READ)
  async getSchedulePdf(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { filename, buffer } = await this.pdfService.generateSchedulePdf(user.companyId!, id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    res.send(buffer);
  }
}
