import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CustomerType } from '@prisma/client';
import { IsArray, IsEnum, IsOptional, IsString } from 'class-validator';
import { Permission } from '@buildtrack/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { CustomersService } from './customers.service';

class CreateCustomerDto {
  @IsString() code!: string;
  @IsString() name!: string;
  @IsOptional() @IsEnum(CustomerType) customerType?: CustomerType;
  @IsOptional() @IsString() companyName?: string;
  @IsOptional() @IsString() contactPerson?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() whatsappPhone?: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() gstin?: string;
  @IsOptional() @IsString() pan?: string;
  @IsOptional() @IsString() stateCode?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() billingAddress?: string;
  @IsOptional() @IsString() siteAddress?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() pinCode?: string;
  @IsOptional() @IsString() country?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsArray() additionalContacts?: any[];
  @IsOptional() @IsArray() additionalAddresses?: any[];
}

class UpdateCustomerDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsEnum(CustomerType) customerType?: CustomerType;
  @IsOptional() @IsString() companyName?: string;
  @IsOptional() @IsString() contactPerson?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() whatsappPhone?: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() gstin?: string;
  @IsOptional() @IsString() pan?: string;
  @IsOptional() @IsString() stateCode?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() billingAddress?: string;
  @IsOptional() @IsString() siteAddress?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() pinCode?: string;
  @IsOptional() @IsString() country?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsArray() additionalContacts?: any[];
  @IsOptional() @IsArray() additionalAddresses?: any[];
}

@ApiTags('Customers')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  @RequirePermissions(Permission.CUSTOMERS_READ)
  list(@CurrentUser() user: AuthUser) {
    return this.customersService.listCustomers(user.companyId!);
  }

  @Get(':id')
  @RequirePermissions(Permission.CUSTOMERS_READ)
  getOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.customersService.getCustomer360(user.companyId!, id);
  }

  @Post()
  @RequirePermissions(Permission.CUSTOMERS_WRITE)
  create(@CurrentUser() user: AuthUser, @Body() body: CreateCustomerDto) {
    return this.customersService.createCustomer(user.companyId!, user.userId, body);
  }

  @Patch(':id')
  @RequirePermissions(Permission.CUSTOMERS_WRITE)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateCustomerDto,
  ) {
    return this.customersService.updateCustomer(user.companyId!, user.userId, id, body);
  }
}
