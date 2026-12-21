import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import type { Request } from 'express';
import { QuotationsService } from './quotations.service';

class PublicDecisionDto {
  @IsString() decision!: 'ACCEPTED' | 'REJECTED' | 'UNDER_NEGOTIATION';
  @IsString() customerName!: string;
  @IsOptional() @IsString() customerEmail?: string;
  @IsOptional() @IsString() comments?: string;
  @IsOptional() @IsString() signatureData?: string;
}

@ApiTags('Public Quotation Approval')
@Controller('public/quotations')
export class PublicQuotationsController {
  constructor(private readonly quotationsService: QuotationsService) {}

  @Get(':token')
  getPublicQuotation(@Param('token') token: string) {
    return this.quotationsService.getPublicQuotationByToken(token);
  }

  @Post(':token/decide')
  submitDecision(
    @Param('token') token: string,
    @Body() body: PublicDecisionDto,
    @Req() req: Request,
  ) {
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket?.remoteAddress ||
      undefined;
    return this.quotationsService.decidePublicByToken(token, {
      ...body,
      ipAddress: ip,
    });
  }
}
