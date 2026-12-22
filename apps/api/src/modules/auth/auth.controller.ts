import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { THEME_PREFERENCES } from '@buildtrack/shared';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';

class RegisterCompanyRequest {
  @IsString()
  companyName!: string;

  @IsString()
  companyCode!: string;

  @IsOptional()
  @IsString()
  legalName?: string;

  @IsOptional()
  @IsString()
  gstin?: string;

  @IsOptional()
  @IsString()
  pan?: string;

  @IsOptional()
  @IsString()
  stateCode?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsString()
  adminFullName!: string;

  @IsEmail()
  adminEmail!: string;

  @IsString()
  @MinLength(6)
  adminPassword!: string;

  @IsOptional()
  @IsString()
  adminPhone?: string;

  @IsOptional()
  @IsString()
  planCode?: string;
}

class LoginRequest {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;
}

class UpdatePreferencesRequest {
  @IsIn(THEME_PREFERENCES)
  themePreference!: string;
}

class ForgotPasswordRequest {
  @IsEmail()
  email!: string;
}

class ResetPasswordRequest {
  @IsString()
  token!: string;

  @IsString()
  @MinLength(12)
  newPassword!: string;

  @IsString()
  @MinLength(12)
  confirmPassword!: string;
}

class ChangePasswordRequest {
  @IsString()
  currentPassword!: string;

  @IsString()
  @MinLength(12)
  newPassword!: string;

  @IsString()
  @MinLength(12)
  confirmPassword!: string;
}

class DemoRequestDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  @MinLength(8)
  mobile!: string;

  @IsString()
  @MinLength(2)
  companyName!: string;

  @IsString()
  @MinLength(2)
  city!: string;

  @IsString()
  demoFor!: string;

  @IsString()
  @MinLength(3)
  message!: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register-company')
  registerCompany(@Body() body: RegisterCompanyRequest) {
    return this.authService.registerCompany(body);
  }

  @Post('login')
  login(@Body() body: LoginRequest) {
    return this.authService.login(body);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return this.authService.getProfile(user.userId);
  }

  @Patch('preferences')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  updatePreferences(
    @CurrentUser() user: AuthUser,
    @Body() body: UpdatePreferencesRequest,
  ) {
    return this.authService.updatePreferences(user.userId, body);
  }

  @Get('smtp-status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  smtpStatus() {
    return this.authService.getSmtpStatus();
  }

  @Post('forgot-password')
  forgotPassword(@Body() body: ForgotPasswordRequest, @Req() req: Request) {
    const forwarded = req.headers['x-forwarded-for'];
    const clientIp = Array.isArray(forwarded)
      ? forwarded[0]
      : forwarded?.split(',')[0]?.trim() || req.ip || 'unknown';
    return this.authService.forgotPassword(body.email, clientIp);
  }

  @Post('reset-password')
  resetPassword(@Body() body: ResetPasswordRequest) {
    return this.authService.resetPassword(body);
  }

  @Post('change-password')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() body: ChangePasswordRequest,
  ) {
    return this.authService.changePassword(user.userId, body);
  }

  @Post('demo-request')
  submitDemoRequest(@Body() body: DemoRequestDto, @Req() req: Request) {
    const forwarded = req.headers['x-forwarded-for'];
    const clientIp = Array.isArray(forwarded)
      ? forwarded[0]
      : forwarded?.split(',')[0]?.trim() || req.ip || 'unknown';
    return this.authService.submitDemoRequest(body, clientIp);
  }
}
