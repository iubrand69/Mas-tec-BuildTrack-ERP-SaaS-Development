import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permission } from '@buildtrack/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { AccountingService } from './accounting.service';

@ApiTags('Accounting')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('accounting')
export class AccountingController {
  constructor(private readonly accountingService: AccountingService) {}

  @Get('accounts')
  @RequirePermissions(Permission.ACCOUNTING_READ)
  listAccounts(@CurrentUser() user: AuthUser) {
    return this.accountingService.listAccounts(user.companyId!);
  }

  @Get('journals')
  @RequirePermissions(Permission.ACCOUNTING_READ)
  listJournals(
    @CurrentUser() user: AuthUser,
    @Query('projectId') projectId?: string,
  ) {
    return this.accountingService.listJournals(user.companyId!, projectId);
  }

  @Get('trial-balance')
  @RequirePermissions(Permission.ACCOUNTING_READ)
  getTrialBalance(@CurrentUser() user: AuthUser) {
    return this.accountingService.getTrialBalance(user.companyId!);
  }

  @Post('journals/:id/reverse')
  @RequirePermissions(Permission.ACCOUNTING_POST)
  reverseJournal(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { reason: string },
  ) {
    return this.accountingService.reverseJournal(
      user.companyId!,
      id,
      user.userId,
      body.reason || 'Manual reversal',
    );
  }
}
