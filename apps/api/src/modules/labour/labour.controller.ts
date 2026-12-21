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
import { AttendanceStatus, PaymentMode, WageModel } from '@prisma/client';
import { IsEnum, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { Permission } from '@buildtrack/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { LabourService } from './labour.service';

class CreateContractorDto {
  @IsString() code!: string;
  @IsString() name!: string;
  @IsOptional() @IsString() contactPerson?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() gstin?: string;
  @IsOptional() @IsString() pan?: string;
  @IsOptional() @IsString() stateCode?: string;
  @IsOptional() @IsString() tradeSpecialty?: string;
  @IsOptional() @IsNumber() @Min(0) commissionPercent?: number;
}

class CreateWorkerDto {
  @IsString() code!: string;
  @IsString() fullName!: string;
  @IsOptional() @IsString() phone?: string;
  @IsString() trade!: string;
  @IsEnum(WageModel) wageModel!: WageModel;
  @IsNumber() @Min(0) baseRate!: number;
  @IsOptional() @IsNumber() @Min(0) overtimeHourlyRate?: number;
  @IsOptional() @IsString() contractorId?: string;
  @IsOptional() @IsString() idProofNumber?: string;
}

class RecordAttendanceDto {
  @IsString() projectId!: string;
  @IsString() siteId!: string;
  @IsString() labourId!: string;
  @IsString() attendanceDate!: string;
  @IsEnum(AttendanceStatus) status!: AttendanceStatus;
  @IsOptional() @IsNumber() @Min(0) regularHours?: number;
  @IsOptional() @IsNumber() @Min(0) overtimeHours?: number;
  @IsOptional() @IsString() notes?: string;
}

class CreateMeasurementDto {
  @IsString() projectId!: string;
  @IsString() siteId!: string;
  @IsString() labourId!: string;
  @IsString() workDate!: string;
  @IsString() taskDescription!: string;
  @IsString() unit!: string;
  @IsNumber() @Min(0.001) quantity!: number;
  @IsNumber() @Min(0.01) ratePerUnit!: number;
}

class CalculateWageRunDto {
  @IsString() projectId!: string;
  @IsString() siteId!: string;
  @IsString() periodStart!: string;
  @IsString() periodEnd!: string;
}

class IssueAdvanceDto {
  @IsString() projectId!: string;
  @IsString() siteId!: string;
  @IsString() labourId!: string;
  @IsString() advanceDate!: string;
  @IsNumber() @Min(0.01) amount!: number;
  @IsEnum(PaymentMode) paymentMode!: PaymentMode;
  @IsOptional() @IsString() referenceNo?: string;
  @IsOptional() @IsString() notes?: string;
}

class RecordPaymentDto {
  @IsString() wageSheetItemId!: string;
  @IsString() paymentDate!: string;
  @IsNumber() @Min(0.01) amount!: number;
  @IsEnum(PaymentMode) paymentMode!: PaymentMode;
  @IsOptional() @IsString() referenceNo?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
  @IsOptional() @IsString() notes?: string;
}

class UpdateAttendanceDto {
  @IsOptional() @IsEnum(AttendanceStatus) status?: AttendanceStatus;
  @IsOptional() @IsNumber() @Min(0) @Max(24) regularHours?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(16) overtimeHours?: number;
  @IsOptional() @IsString() notes?: string;
}

class DirectPaymentDto {
  @IsString() labourId!: string;
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() projectId?: string;
  @IsString() paymentDate!: string;
  @IsNumber() @Min(0.01) amount!: number;
  @IsEnum(PaymentMode) paymentMode!: PaymentMode;
  @IsOptional() @IsString() referenceNo?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
  @IsOptional() @IsString() notes?: string;
}

@ApiTags('Labour & Wages')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('labour')
export class LabourController {
  constructor(private readonly labourService: LabourService) {}

  @Get('contractors')
  @RequirePermissions(Permission.LABOUR_READ)
  listContractors(@CurrentUser() user: AuthUser) {
    return this.labourService.listContractors(user.companyId!);
  }

  @Post('contractors')
  @RequirePermissions(Permission.LABOUR_WRITE)
  createContractor(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateContractorDto,
  ) {
    return this.labourService.createContractor(user.companyId!, user.userId, body);
  }

  @Get('workers')
  @RequirePermissions(Permission.LABOUR_READ)
  listWorkers(@CurrentUser() user: AuthUser) {
    return this.labourService.listWorkers(user.companyId!);
  }

  @Post('workers')
  @RequirePermissions(Permission.LABOUR_WRITE)
  createWorker(@CurrentUser() user: AuthUser, @Body() body: CreateWorkerDto) {
    return this.labourService.createWorker(user.companyId!, user.userId, body);
  }

  @Get('attendance')
  @RequirePermissions(Permission.ATTENDANCE_READ)
  listAttendance(
    @CurrentUser() user: AuthUser,
    @Query('projectId') projectId?: string,
    @Query('siteId') siteId?: string,
    @Query('date') date?: string,
  ) {
    return this.labourService.listAttendance(user.companyId!, {
      projectId,
      siteId,
      date,
    });
  }

  @Post('attendance')
  @RequirePermissions(Permission.ATTENDANCE_WRITE)
  recordAttendance(
    @CurrentUser() user: AuthUser,
    @Body() body: RecordAttendanceDto,
  ) {
    return this.labourService.recordAttendance(user.companyId!, user.userId, body);
  }

  @Patch('attendance/:id')
  @RequirePermissions(Permission.ATTENDANCE_WRITE)
  updateAttendance(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateAttendanceDto,
  ) {
    return this.labourService.updateAttendance(user.companyId!, user.userId, id, body);
  }

  @Get('measurements')
  @RequirePermissions(Permission.LABOUR_READ)
  listMeasurements(
    @CurrentUser() user: AuthUser,
    @Query('projectId') projectId?: string,
    @Query('siteId') siteId?: string,
  ) {
    return this.labourService.listMeasurements(user.companyId!, projectId, siteId);
  }

  @Post('measurements')
  @RequirePermissions(Permission.WORK_MEASUREMENT_WRITE)
  createMeasurement(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateMeasurementDto,
  ) {
    return this.labourService.createMeasurement(user.companyId!, user.userId, body);
  }

  @Get('wage-runs')
  @RequirePermissions(Permission.LABOUR_READ)
  listWageRuns(@CurrentUser() user: AuthUser) {
    return this.labourService.listWageRuns(user.companyId!);
  }

  @Post('wage-runs/calculate')
  @RequirePermissions(Permission.WAGES_CALCULATE)
  calculateWageRun(
    @CurrentUser() user: AuthUser,
    @Body() body: CalculateWageRunDto,
  ) {
    return this.labourService.calculateWageRun(user.companyId!, user.userId, body);
  }

  @Post('wage-runs/:id/approve')
  @RequirePermissions(Permission.WAGES_APPROVE)
  approveWageRun(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.labourService.approveWageRun(user.companyId!, user.userId, id);
  }

  @Post('advances')
  @RequirePermissions(Permission.LABOUR_PAYMENT_WRITE)
  issueAdvance(@CurrentUser() user: AuthUser, @Body() body: IssueAdvanceDto) {
    return this.labourService.issueAdvance(user.companyId!, user.userId, body);
  }

  @Post('payments')
  @RequirePermissions(Permission.LABOUR_PAYMENT_WRITE)
  recordPayment(@CurrentUser() user: AuthUser, @Body() body: RecordPaymentDto) {
    return this.labourService.recordWagePayment(user.companyId!, user.userId, body);
  }

  @Get('workers/:id/ledger')
  @RequirePermissions(Permission.LABOUR_READ)
  getWorkerLedger(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.labourService.getLabourLedger(user.companyId!, id);
  }

  @Post('direct-payment')
  @RequirePermissions(Permission.LABOUR_PAYMENT_WRITE)
  recordDirectPayment(
    @CurrentUser() user: AuthUser,
    @Body() body: DirectPaymentDto,
  ) {
    return this.labourService.recordDirectPayment(user.companyId!, user.userId, body);
  }

  @Get('weekly-report')
  @RequirePermissions(Permission.LABOUR_READ)
  getWeeklyReport(
    @CurrentUser() user: AuthUser,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('siteId') siteId?: string,
    @Query('search') search?: string,
  ) {
    return this.labourService.getWeeklyReport(user.companyId!, {
      fromDate,
      toDate,
      siteId,
      search,
    });
  }
}
