import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StockMovementType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Permission } from '@buildtrack/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { InventoryService } from './inventory.service';

class TransferItemDto {
  @IsString() materialId!: string;
  @IsNumber() @Min(0.001) quantity!: number;
}

class StockTransferDto {
  @IsString() fromWarehouseId!: string;
  @IsString() toWarehouseId!: string;
  @IsString() projectId!: string;
  @IsOptional() @IsString() siteId?: string;
  @IsString() transferDate!: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => TransferItemDto) items!: TransferItemDto[];
}

class MaterialActionDto {
  @IsString() warehouseId!: string;
  @IsString() materialId!: string;
  @IsString() projectId!: string;
  @IsString() siteId!: string;
  @IsNumber() @Min(0.001) quantity!: number;
  @IsString() activityTag!: string;
  @IsOptional() @IsString() notes?: string;
}

class WastageOrReturnDto {
  @IsEnum(['WASTAGE', 'RETURN_TO_SUPPLIER', 'RETURN_TO_WAREHOUSE'])
  movementType!: 'WASTAGE' | 'RETURN_TO_SUPPLIER' | 'RETURN_TO_WAREHOUSE';
  @IsString() warehouseId!: string;
  @IsOptional() @IsString() targetWarehouseId?: string;
  @IsString() materialId!: string;
  @IsString() projectId!: string;
  @IsOptional() @IsString() siteId?: string;
  @IsNumber() @Min(0.001) quantity!: number;
  @IsString() reason!: string;
}

@ApiTags('Inventory & Warehouses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('warehouses')
  @RequirePermissions(Permission.INVENTORY_READ)
  listWarehouses(@CurrentUser() user: AuthUser) {
    return this.inventoryService.listWarehouses(user.companyId!);
  }

  @Get('balances')
  @RequirePermissions(Permission.INVENTORY_READ)
  listBalances(
    @CurrentUser() user: AuthUser,
    @Query('warehouseId') warehouseId?: string,
  ) {
    return this.inventoryService.listBalances(user.companyId!, warehouseId);
  }

  @Get('movements')
  @RequirePermissions(Permission.INVENTORY_READ)
  listMovements(
    @CurrentUser() user: AuthUser,
    @Query('warehouseId') warehouseId?: string,
    @Query('materialId') materialId?: string,
    @Query('movementType') movementType?: StockMovementType,
  ) {
    return this.inventoryService.listMovements(user.companyId!, {
      warehouseId,
      materialId,
      movementType,
    });
  }

  @Post('transfers')
  @RequirePermissions(Permission.STOCK_TRANSFER_WRITE)
  transferStock(@CurrentUser() user: AuthUser, @Body() body: StockTransferDto) {
    return this.inventoryService.transferStock(user.companyId!, user.userId, body);
  }

  @Post('issuance')
  @RequirePermissions(Permission.MATERIAL_CONSUMPTION_WRITE)
  issueToWork(@CurrentUser() user: AuthUser, @Body() body: MaterialActionDto) {
    return this.inventoryService.recordIssuance(user.companyId!, user.userId, body);
  }

  @Post('consumption')
  @RequirePermissions(Permission.MATERIAL_CONSUMPTION_WRITE)
  consumeMaterial(@CurrentUser() user: AuthUser, @Body() body: MaterialActionDto) {
    return this.inventoryService.recordConsumption(user.companyId!, user.userId, body);
  }

  @Post('wastage-returns')
  @RequirePermissions(Permission.MATERIAL_WASTAGE_RETURN_WRITE)
  wastageOrReturn(@CurrentUser() user: AuthUser, @Body() body: WastageOrReturnDto) {
    return this.inventoryService.recordWastageOrReturn(user.companyId!, user.userId, body);
  }
}
