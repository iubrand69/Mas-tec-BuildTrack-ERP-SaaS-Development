import {
  Controller,
  Get,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DocumentActionType } from '@prisma/client';
import { Response } from 'express';
import { DocumentType, Permission } from '@buildtrack/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { DocumentsService } from './documents.service';

@ApiTags('Documents, Printing & PDF Export')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Get('data')
  getDocumentData(
    @CurrentUser() user: AuthUser,
    @Query('documentType') documentType: DocumentType,
    @Query('bookingId') bookingId?: string,
    @Query('invoiceId') invoiceId?: string,
    @Query('quotationId') quotationId?: string,
    @Query('technicianId') technicianId?: string,
    @Query('amcId') amcId?: string,
    @Query('warrantyId') warrantyId?: string,
    @Query('action') action?: DocumentActionType,
    @Query('includePhotos') includePhotos?: string,
  ) {
    return this.documentsService.getDocumentPayload(user, {
      documentType,
      bookingId,
      invoiceId,
      quotationId,
      technicianId,
      amcId,
      warrantyId,
      action: action ?? DocumentActionType.PREVIEW,
      includePhotos: includePhotos !== 'false',
    });
  }

  @Get('pdf')
  async downloadPdf(
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
    @Query('documentType') documentType: DocumentType,
    @Query('bookingId') bookingId?: string,
    @Query('invoiceId') invoiceId?: string,
    @Query('quotationId') quotationId?: string,
    @Query('technicianId') technicianId?: string,
    @Query('amcId') amcId?: string,
    @Query('warrantyId') warrantyId?: string,
    @Query('includePhotos') includePhotos?: string,
  ) {
    const { filename, buffer } = await this.documentsService.generatePdfBuffer(user, {
      documentType,
      bookingId,
      invoiceId,
      quotationId,
      technicianId,
      amcId,
      warrantyId,
      includePhotos: includePhotos !== 'false',
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  @Get('logs')
  @RequirePermissions(Permission.AUDIT_READ)
  listLogs(
    @CurrentUser() user: AuthUser,
    @Query('entityId') entityId?: string,
  ) {
    return this.documentsService.listAccessLogs(user.companyId!, entityId);
  }
}
