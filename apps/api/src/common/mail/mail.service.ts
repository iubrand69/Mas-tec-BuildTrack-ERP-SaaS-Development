import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  isSmtpConfigured(): boolean {
    return Boolean(
      process.env.SMTP_HOST?.trim() &&
        process.env.SMTP_USER?.trim() &&
        process.env.SMTP_PASS?.trim(),
    );
  }

  getAppBaseUrl(): string {
    const raw =
      process.env.APP_BASE_URL?.trim() ||
      process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
      'https://mastec.store';
    return raw.replace(/\/+$/, '');
  }

  async sendPasswordResetEmail(params: {
    to: string;
    fullName: string;
    resetUrl: string;
  }): Promise<{ sent: boolean; reason?: string }> {
    if (!this.isSmtpConfigured()) {
      this.logger.warn(
        'SMTP is not configured (SMTP_HOST/SMTP_USER/SMTP_PASS missing). Password reset email was not sent.',
      );
      return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
    }

    const host = process.env.SMTP_HOST!.trim();
    const port = Number(process.env.SMTP_PORT || 465);
    const secure =
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE === 'true'
        : port === 465;
    const user = process.env.SMTP_USER!.trim();
    const pass = process.env.SMTP_PASS!.trim();
    const from = process.env.SMTP_FROM?.trim() || `"MasTec BuildTrack ERP" <${user}>`;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    const subject = 'MasTec BuildTrack ERP — Password Reset Request';
    const text = [
      `Hello ${params.fullName},`,
      '',
      'We received a request to reset your MasTec BuildTrack ERP password.',
      'Open the link below within 15 minutes to set a new password:',
      params.resetUrl,
      '',
      'If you did not request this, you can safely ignore this email.',
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
        <h2 style="margin-bottom: 8px;">Password Reset Request</h2>
        <p>Hello ${params.fullName},</p>
        <p>We received a request to reset your <strong>MasTec BuildTrack ERP</strong> password. This link expires in <strong>15 minutes</strong> and can only be used once.</p>
        <p style="margin: 24px 0;">
          <a href="${params.resetUrl}" style="background: #f59e0b; color: #0f172a; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
            Reset Password
          </a>
        </p>
        <p style="font-size: 12px; color: #475569;">If the button does not work, copy and paste this URL:<br/>${params.resetUrl}</p>
        <p style="font-size: 12px; color: #64748b;">If you did not request a password reset, please ignore this email.</p>
      </div>
    `;

    try {
      await transporter.sendMail({
        from,
        to: params.to,
        subject,
        text,
        html,
      });
      return { sent: true };
    } catch (err: any) {
      this.logger.error(`Failed to send password reset email: ${err?.message || String(err)}`);
      return { sent: false, reason: 'SMTP_SEND_FAILED' };
    }
  }
}
