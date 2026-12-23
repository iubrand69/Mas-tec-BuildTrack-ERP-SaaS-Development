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
      process.env.APP_URL?.trim() ||
      process.env.APP_BASE_URL?.trim() ||
      process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
      'https://mastec.store';
    return raw.replace(/\/+$/, '');
  }

  private getSmtpConfig() {
    const host = process.env.SMTP_HOST?.trim() || '';
    const parsedPort = Number(process.env.SMTP_PORT || 465);
    const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 465;
    const rawSecure = process.env.SMTP_SECURE?.trim().toLowerCase();
    const secure =
      rawSecure === 'true'
        ? true
        : rawSecure === 'false'
          ? false
          : port === 465;
    const user = process.env.SMTP_USER?.trim() || '';
    const pass = process.env.SMTP_PASS?.trim() || '';
    const from = process.env.SMTP_FROM?.trim() || (user ? `"MasTec BuildTrack ERP" <${user}>` : '');
    return { host, port, secure, user, pass, from };
  }

  private createTransporter() {
    const cfg = this.getSmtpConfig();
    return nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      requireTLS: !cfg.secure && cfg.port === 587,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: { user: cfg.user, pass: cfg.pass },
    });
  }

  getDiagnostics() {
    const cfg = this.getSmtpConfig();
    const missingVars: string[] = [];
    if (!cfg.host) missingVars.push('SMTP_HOST');
    if (!cfg.user) missingVars.push('SMTP_USER');
    if (!cfg.pass) missingVars.push('SMTP_PASS');

    return {
      configured: missingVars.length === 0,
      missingVars,
      host: cfg.host || null,
      port: cfg.port,
      secure: cfg.secure,
      tlsMode: cfg.secure ? 'SSL/TLS (465)' : cfg.port === 587 ? 'STARTTLS (587)' : 'Custom TLS',
      from: cfg.from || null,
      appUrl: this.getAppBaseUrl(),
    };
  }

  async verifyConnection(): Promise<{
    ok: boolean;
    message: string;
    diagnostics: ReturnType<MailService['getDiagnostics']>;
  }> {
    const diagnostics = this.getDiagnostics();
    if (!diagnostics.configured) {
      return {
        ok: false,
        message: `SMTP is not configured on the server. Missing: ${diagnostics.missingVars.join(', ')}.`,
        diagnostics,
      };
    }

    try {
      const transporter = this.createTransporter();
      await transporter.verify();
      this.logger.log(
        `SMTP connection verified (${diagnostics.host}:${diagnostics.port}, ${diagnostics.tlsMode}).`,
      );
      return {
        ok: true,
        message: `SMTP connection verified (${diagnostics.host}:${diagnostics.port}, ${diagnostics.tlsMode}).`,
        diagnostics,
      };
    } catch (err: any) {
      const errMsg = err?.message || String(err);
      this.logger.error(`SMTP verification failed (${diagnostics.host}:${diagnostics.port}): ${errMsg}`);
      return {
        ok: false,
        message: `SMTP connection failed: ${errMsg}`,
        diagnostics,
      };
    }
  }

  async sendTestEmail(to: string): Promise<{
    sent: boolean;
    messageId?: string;
    message: string;
  }> {
    const diagnostics = this.getDiagnostics();
    if (!diagnostics.configured) {
      return {
        sent: false,
        message: `SMTP is not configured on the server. Missing: ${diagnostics.missingVars.join(', ')}.`,
      };
    }

    const cfg = this.getSmtpConfig();
    try {
      const transporter = this.createTransporter();
      const info = await transporter.sendMail({
        from: cfg.from,
        to,
        subject: 'MasTec BuildTrack ERP — Production SMTP Test Email',
        text: [
          'This is a test email from MasTec BuildTrack ERP.',
          `App URL: ${diagnostics.appUrl}`,
          `SMTP Host: ${diagnostics.host}:${diagnostics.port} (${diagnostics.tlsMode})`,
          `Timestamp: ${new Date().toISOString()}`,
        ].join('\n'),
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
            <h2 style="margin-bottom: 8px;">MasTec BuildTrack ERP — SMTP Test</h2>
            <p>Your production SMTP email delivery is working properly.</p>
            <ul style="font-size: 13px; color: #334155;">
              <li><strong>App URL:</strong> ${diagnostics.appUrl}</li>
              <li><strong>SMTP Server:</strong> ${diagnostics.host}:${diagnostics.port} (${diagnostics.tlsMode})</li>
              <li><strong>Timestamp:</strong> ${new Date().toISOString()}</li>
            </ul>
          </div>
        `,
      });
      this.logger.log(`SMTP test email sent (messageId=${info?.messageId || 'unknown'}).`);
      return {
        sent: true,
        messageId: info?.messageId,
        message: `Test email sent to ${to}.`,
      };
    } catch (err: any) {
      const errMsg = err?.message || String(err);
      this.logger.error(`Failed to send SMTP test email: ${errMsg}`);
      return {
        sent: false,
        message: `Failed to send test email: ${errMsg}`,
      };
    }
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

    const cfg = this.getSmtpConfig();
    const transporter = this.createTransporter();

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
        from: cfg.from,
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

  async sendDemoRequestConfirmationEmail(params: {
    to: string;
    name: string;
    companyName: string;
    demoFor: string;
  }): Promise<{ sent: boolean; reason?: string }> {
    if (!this.isSmtpConfigured()) {
      this.logger.warn(
        'SMTP is not configured (SMTP_HOST/SMTP_USER/SMTP_PASS missing). Demo confirmation email was not sent.',
      );
      return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
    }

    const escapeHtml = (val: string) =>
      val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const cfg = this.getSmtpConfig();
    const transporter = this.createTransporter();
    const safeName = escapeHtml(params.name);
    const safeCompany = escapeHtml(params.companyName);
    const safeDemoFor = escapeHtml(params.demoFor);

    const subject = 'MasTec BuildTrack ERP — Demo Request Received';
    const text = [
      `Hello ${params.name},`,
      '',
      `Thank you for contacting MasTec! We have received your personalized demo request for ${params.companyName} (${params.demoFor}).`,
      'Our team will reach out to you shortly to schedule a live walkthrough.',
      '',
      'For urgent assistance, call +91 93110 04411.',
      '',
      'Regards,',
      'MasTec BuildTrack ERP Team',
      this.getAppBaseUrl(),
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
        <h2 style="margin-bottom: 8px;">Demo Request Received</h2>
        <p>Hello ${safeName},</p>
        <p>Thank you for contacting <strong>MasTec BuildTrack ERP</strong>. We have received your personalized demo request for <strong>${safeCompany}</strong> (${safeDemoFor}).</p>
        <p>Our product specialist will contact you shortly to schedule your live walkthrough.</p>
        <p style="font-size: 13px; color: #475569; margin-top: 20px;">Need immediate help? Call us at <strong>+91 93110 04411</strong>.</p>
        <p style="font-size: 12px; color: #64748b; margin-top: 24px;">MasTec Business Management Ecosystem · <a href="${this.getAppBaseUrl()}">${this.getAppBaseUrl()}</a></p>
      </div>
    `;

    try {
      await transporter.sendMail({
        from: cfg.from,
        to: params.to,
        subject,
        text,
        html,
      });
      return { sent: true };
    } catch (err: any) {
      this.logger.error(`Failed to send demo confirmation email: ${err?.message || String(err)}`);
      return { sent: false, reason: 'SMTP_SEND_FAILED' };
    }
  }
}
