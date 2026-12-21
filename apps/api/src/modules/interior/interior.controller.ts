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
import { BusinessDivision } from '@prisma/client';
import { Permission } from '@buildtrack/shared';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { InteriorService } from './interior.service';
import { InteriorPdfService, InteriorReportMode } from './interior-pdf.service';

class UpsertCategoryDto {
  @IsOptional() @IsString() code?: string;
  @IsString() name!: string;
  @IsOptional() @IsString() budgetGroup?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsArray() customFieldsSchema?: any[];
  @IsOptional() @IsArray() subcategories?: string[];
  @IsOptional() @IsBoolean() isActive?: boolean;
}

class UpdateCategoryDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() budgetGroup?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsArray() customFieldsSchema?: any[];
  @IsOptional() @IsBoolean() isActive?: boolean;
}

class AddSubcategoryDto {
  @IsString() name!: string;
}

class UpsertInteriorProductDto {
  @IsOptional() @IsString() categoryId?: string;
  @IsOptional() @IsString() subcategoryId?: string;
  @IsOptional() @IsString() materialId?: string;
  @IsOptional() @IsString() sku?: string;
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() categoryName?: string;
  @IsOptional() @IsString() subcategoryName?: string;
  @IsOptional() @IsString() brand?: string;
  @IsOptional() @IsString() manufacturer?: string;
  @IsOptional() @IsString() modelNumber?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() materialType?: string;
  @IsOptional() @IsString() materialGrade?: string;
  @IsOptional() @IsString() dimensions?: string;
  @IsOptional() @IsString() thickness?: string;
  @IsOptional() @IsString() colour?: string;
  @IsOptional() @IsString() finish?: string;
  @IsOptional() @IsString() texture?: string;
  @IsOptional() @IsString() designPattern?: string;
  @IsOptional() @IsString() technicalSpecs?: string;
  @IsOptional() @IsString() installationMethod?: string;
  @IsOptional() @IsString() warranty?: string;
  @IsOptional() @IsString() manufacturerUrl?: string;
  @IsOptional() @IsString() productUrl?: string;
  @IsOptional() @IsString() datasheetUrl?: string;
  @IsOptional() @IsString() primaryImageUrl?: string;
  @IsOptional() @IsString() defaultUnit?: string;
  @IsOptional() @IsNumber() defaultRate?: number;
  @IsOptional() @IsString() pricingMode?: string;
  @IsOptional() @IsObject() customAttributes?: Record<string, any>;
  @IsOptional() @IsArray() galleryImages?: any[];
  @IsOptional() @IsArray() specifications?: any[];
  @IsOptional() @IsBoolean() isActive?: boolean;
}

class UpsertInteriorProjectDto {
  @IsOptional() @IsString() code?: string;
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() projectType?: string;
  @IsOptional() @IsString() packageTier?: string;
  @IsOptional() @IsObject() packageConfig?: Record<string, any>;
  @IsOptional() @IsString() projectId?: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() clientName?: string;
  @IsOptional() @IsString() siteAddress?: string;
  @IsOptional() @IsNumber() areaSqFt?: number;
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsBoolean() clientPriceVisible?: boolean;
  @IsOptional() @IsObject() approvalPolicy?: Record<string, any>;
  @IsOptional() @IsNumber() taxRate?: number;
  @IsOptional() @IsString() discountType?: string;
  @IsOptional() @IsNumber() discountValue?: number;
  @IsOptional() @IsNumber() installationCost?: number;
  @IsOptional() @IsNumber() transportCost?: number;
  @IsOptional() @IsNumber() otherCharges?: number;
  @IsOptional() @IsString() termsAndConditions?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsArray() floors?: any[];
  @IsOptional() @IsArray() rooms?: any[];
}

class AddFloorDto {
  @IsString() name!: string;
  @IsOptional() @IsNumber() levelOrder?: number;
  @IsOptional() @IsString() notes?: string;
}

class UpsertRoomDto {
  @IsOptional() @IsString() floorId?: string;
  @IsOptional() @IsString() roomType?: string;
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsNumber() areaSqFt?: number;
  @IsOptional() @IsString() dimensions?: string;
  @IsOptional() @IsString() referenceImageUrl?: string;
  @IsOptional() @IsString() notes?: string;
}

class UpsertSelectionDto {
  @IsOptional() @IsString() roomId?: string;
  @IsOptional() @IsString() floorId?: string;
  @IsOptional() @IsString() categoryId?: string;
  @IsOptional() @IsString() productId?: string;
  @IsOptional() @IsString() materialId?: string;
  @IsOptional() @IsString() productName?: string;
  @IsOptional() @IsString() categoryName?: string;
  @IsOptional() @IsString() subcategoryName?: string;
  @IsOptional() @IsString() budgetGroup?: string;
  @IsOptional() @IsString() brand?: string;
  @IsOptional() @IsString() manufacturer?: string;
  @IsOptional() @IsString() modelNumber?: string;
  @IsOptional() @IsString() sku?: string;
  @IsOptional() @IsString() primaryImageUrl?: string;
  @IsOptional() @IsArray() galleryImages?: any[];
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() materialType?: string;
  @IsOptional() @IsString() materialGrade?: string;
  @IsOptional() @IsString() dimensions?: string;
  @IsOptional() @IsString() thickness?: string;
  @IsOptional() @IsString() colour?: string;
  @IsOptional() @IsString() finish?: string;
  @IsOptional() @IsString() texture?: string;
  @IsOptional() @IsString() designPattern?: string;
  @IsOptional() @IsString() technicalSpecs?: string;
  @IsOptional() @IsString() installationMethod?: string;
  @IsOptional() @IsString() warranty?: string;
  @IsOptional() @IsString() manufacturerUrl?: string;
  @IsOptional() @IsString() productUrl?: string;
  @IsOptional() @IsString() datasheetUrl?: string;
  @IsOptional() @IsObject() customFields?: Record<string, any>;
  @IsOptional() @IsString() pricingMode?: string;
  @IsOptional() @IsNumber() quantity?: number;
  @IsOptional() @IsString() unit?: string;
  @IsOptional() @IsNumber() estimatedRate?: number;
  @IsOptional() @IsNumber() internalCostRate?: number;
  @IsOptional() @IsString() approvalStatus?: string;
  @IsOptional() @IsBoolean() isAlternative?: boolean;
  @IsOptional() @IsString() parentSelectionId?: string;
  @IsOptional() @IsString() comparisonGroupKey?: string;
  @IsOptional() @IsString() referenceImageId?: string;
  @IsOptional() @IsString() remarks?: string;
  @IsOptional() @IsString() changeReason?: string;
}

class CompareRequestDto {
  @IsArray() selectionIds!: string[];
}

class ChooseWinnerDto {
  @IsString() winnerSelectionId!: string;
  @IsArray() loserSelectionIds!: string[];
}

class SubmitApprovalDto {
  @IsArray() selectionIds!: string[];
  @IsString() decision!: 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED' | 'ALTERNATIVE_SUGGESTED' | 'REPLACED';
  @IsOptional() @IsString() decidedByName?: string;
  @IsOptional() @IsString() comments?: string;
}

class AddReferenceImageDto {
  @IsOptional() @IsString() roomId?: string;
  @IsOptional() @IsString() imageType?: string;
  @IsString() title!: string;
  @IsString() imageUrl!: string;
  @IsOptional() @IsString() notes?: string;
}

class CreateMoodBoardDto {
  @IsOptional() @IsString() roomId?: string;
  @IsString() title!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() themePalette?: string;
  @IsOptional() @IsArray() layoutItems?: any[];
}

class CreateQuotationFromInteriorDto {
  @IsOptional() @IsBoolean() approvedOnly?: boolean;
  @IsOptional() @IsEnum(BusinessDivision) division?: BusinessDivision;
  @IsOptional() @IsString() notes?: string;
}

class CreateProcurementFromInteriorDto {
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() requiredDate?: string;
  @IsOptional() @IsArray() selectionIds?: string[];
  @IsOptional() @IsString() notes?: string;
}

class UpdateInstallationDto {
  @IsString() status!: string;
  @IsOptional() @IsString() assignedTo?: string;
  @IsOptional() @IsString() scheduledDate?: string;
  @IsOptional() @IsString() completedDate?: string;
  @IsOptional() @IsString() remarks?: string;
}

@ApiTags('Full Interior Design Product & Material Selection')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('interior')
export class InteriorController {
  constructor(
    private readonly service: InteriorService,
    private readonly pdfService: InteriorPdfService,
  ) {}

  @Get('meta')
  @RequirePermissions(Permission.INTERIOR_READ)
  getMeta(@CurrentUser() user: AuthUser) {
    return this.service.getMeta(user.companyId!);
  }

  @Get('dashboard')
  @RequirePermissions(Permission.INTERIOR_READ)
  getDashboard(@CurrentUser() user: AuthUser) {
    return this.service.getDashboard(user.companyId!);
  }

  // Categories
  @Get('categories')
  @RequirePermissions(Permission.INTERIOR_READ)
  listCategories(@CurrentUser() user: AuthUser) {
    return this.service.listCategories(user.companyId!);
  }

  @Post('categories')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  createCategory(@CurrentUser() user: AuthUser, @Body() body: UpsertCategoryDto) {
    return this.service.createCategory(user.companyId!, user.userId, body);
  }

  @Patch('categories/:id')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  updateCategory(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateCategoryDto,
  ) {
    return this.service.updateCategory(user.companyId!, user.userId, id, body);
  }

  @Post('categories/:id/subcategories')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  addSubcategory(
    @CurrentUser() user: AuthUser,
    @Param('id') categoryId: string,
    @Body() body: AddSubcategoryDto,
  ) {
    return this.service.addSubcategory(user.companyId!, categoryId, body);
  }

  // Product Master Catalogue
  @Get('products')
  @RequirePermissions(Permission.INTERIOR_READ)
  listProducts(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('categoryName') categoryName?: string,
    @Query('brand') brand?: string,
    @Query('materialType') materialType?: string,
    @Query('colour') colour?: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.service.listProducts(user.companyId!, {
      search,
      categoryName,
      brand,
      materialType,
      colour,
      includeInactive: includeInactive === 'true',
    });
  }

  @Post('products')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  createProduct(@CurrentUser() user: AuthUser, @Body() body: UpsertInteriorProductDto) {
    return this.service.createProduct(user.companyId!, user.userId, body);
  }

  @Patch('products/:id')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  updateProduct(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpsertInteriorProductDto,
  ) {
    return this.service.updateProduct(user.companyId!, user.userId, id, body);
  }

  // Interior Projects
  @Get('projects')
  @RequirePermissions(Permission.INTERIOR_READ)
  listProjects(@CurrentUser() user: AuthUser) {
    return this.service.listProjects(user.companyId!);
  }

  @Post('projects')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  createProject(@CurrentUser() user: AuthUser, @Body() body: UpsertInteriorProjectDto) {
    return this.service.createProject(user.companyId!, user.userId, body);
  }

  @Get('projects/:id')
  @RequirePermissions(Permission.INTERIOR_READ)
  getProject(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.getProject(user.companyId!, id, user);
  }

  @Patch('projects/:id')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  updateProject(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpsertInteriorProjectDto,
  ) {
    return this.service.updateProject(user.companyId!, user.userId, id, body);
  }

  // Floors & Rooms
  @Post('projects/:id/floors')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  addFloor(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Body() body: AddFloorDto,
  ) {
    return this.service.addFloor(user.companyId!, projectId, body);
  }

  @Delete('floors/:floorId')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  deleteFloor(@CurrentUser() user: AuthUser, @Param('floorId') floorId: string) {
    return this.service.deleteFloor(user.companyId!, floorId);
  }

  @Post('projects/:id/rooms')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  addRoom(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Body() body: UpsertRoomDto,
  ) {
    return this.service.addRoom(user.companyId!, projectId, body as any);
  }

  @Patch('rooms/:roomId')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  updateRoom(
    @CurrentUser() user: AuthUser,
    @Param('roomId') roomId: string,
    @Body() body: UpsertRoomDto,
  ) {
    return this.service.updateRoom(user.companyId!, roomId, body);
  }

  @Delete('rooms/:roomId')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  deleteRoom(@CurrentUser() user: AuthUser, @Param('roomId') roomId: string) {
    return this.service.deleteRoom(user.companyId!, roomId);
  }

  // Room-Wise Selections & Versioning
  @Post('projects/:id/selections')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  addSelection(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Body() body: UpsertSelectionDto,
  ) {
    return this.service.addSelection(user.companyId!, user.userId, projectId, body);
  }

  @Patch('selections/:selectionId')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  updateSelection(
    @CurrentUser() user: AuthUser,
    @Param('selectionId') selectionId: string,
    @Body() body: UpsertSelectionDto,
  ) {
    return this.service.updateSelection(user.companyId!, user.userId, selectionId, body);
  }

  @Delete('selections/:selectionId')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  deleteSelection(@CurrentUser() user: AuthUser, @Param('selectionId') selectionId: string) {
    return this.service.deleteSelection(user.companyId!, user.userId, selectionId);
  }

  // Product Comparison
  @Post('projects/:id/compare')
  @RequirePermissions(Permission.INTERIOR_READ)
  compareSelections(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Body() body: CompareRequestDto,
  ) {
    return this.service.compareSelections(user.companyId!, projectId, body.selectionIds, user);
  }

  @Post('projects/:id/compare/choose')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  chooseWinner(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Body() body: ChooseWinnerDto,
  ) {
    return this.service.chooseComparisonWinner(
      user.companyId!,
      user.userId,
      projectId,
      body.winnerSelectionId,
      body.loserSelectionIds,
    );
  }

  // Client Approval
  @Post('projects/:id/approvals')
  @RequirePermissions(Permission.INTERIOR_APPROVE)
  submitApproval(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Body() body: SubmitApprovalDto,
  ) {
    return this.service.submitApprovalDecision(user.companyId!, user, projectId, body);
  }

  // Reference Images & Mood Boards
  @Post('projects/:id/reference-images')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  addReferenceImage(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Body() body: AddReferenceImageDto,
  ) {
    return this.service.addReferenceImage(user.companyId!, user.userId, projectId, body);
  }

  @Delete('reference-images/:id')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  deleteReferenceImage(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.deleteReferenceImage(user.companyId!, id);
  }

  @Post('projects/:id/mood-boards')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  createMoodBoard(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Body() body: CreateMoodBoardDto,
  ) {
    return this.service.createMoodBoard(user.companyId!, projectId, body);
  }

  @Delete('mood-boards/:id')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  deleteMoodBoard(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.deleteMoodBoard(user.companyId!, id);
  }

  // ERP Integrations (Quotation, Procurement PR, Installation)
  @Post('projects/:id/create-quotation')
  @RequirePermissions(Permission.QUOTATIONS_WRITE)
  createQuotation(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Body() body: CreateQuotationFromInteriorDto,
  ) {
    return this.service.createQuotationFromInterior(user.companyId!, user.userId, projectId, body);
  }

  @Post('projects/:id/plan-procurement')
  @RequirePermissions(Permission.PR_WRITE)
  planProcurement(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Body() body: CreateProcurementFromInteriorDto,
  ) {
    return this.service.createProcurementRequisitionFromInterior(
      user.companyId!,
      user.userId,
      projectId,
      body,
    );
  }

  @Patch('selections/:selectionId/installation')
  @RequirePermissions(Permission.INTERIOR_WRITE)
  updateInstallation(
    @CurrentUser() user: AuthUser,
    @Param('selectionId') selectionId: string,
    @Body() body: UpdateInstallationDto,
  ) {
    return this.service.updateInstallationRecord(user.companyId!, user.userId, selectionId, body);
  }

  // PDF Reports
  @Get('projects/:id/pdf')
  @RequirePermissions(Permission.INTERIOR_READ)
  async downloadPdf(
    @CurrentUser() user: AuthUser,
    @Param('id') projectId: string,
    @Query('mode') mode?: InteriorReportMode,
    @Query('roomId') roomId?: string,
    @Query('categoryName') categoryName?: string,
    @Query('selectionId') selectionId?: string,
    @Query('selectionIds') selectionIdsCsv?: string,
    @Query('combinedScheduleId') combinedScheduleId?: string,
    @Res() res?: Response,
  ) {
    const selectionIds = selectionIdsCsv ? selectionIdsCsv.split(',').filter(Boolean) : undefined;
    const { buffer, filename } = await this.pdfService.generatePdf(user.companyId!, user, projectId, {
      mode,
      roomId,
      categoryName,
      selectionId,
      selectionIds,
      combinedScheduleId,
    });
    res!.setHeader('Content-Type', 'application/pdf');
    res!.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res!.send(buffer);
  }
}
