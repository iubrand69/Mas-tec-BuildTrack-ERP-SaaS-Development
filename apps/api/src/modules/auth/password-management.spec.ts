import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { AuthService } from './auth.service';
import { CompanyService } from '../company/company.service';
import { RateLimitService } from '../../common/rate-limit/rate-limit.service';
import { MailService } from '../../common/mail/mail.service';

describe('Password Recovery & Management Security', () => {
  it('returns generic response for unknown email without leaking existence', async () => {
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue(null) },
    } as any;
    const mail = {
      isSmtpConfigured: () => false,
      getAppBaseUrl: () => 'https://mastec.store',
      sendPasswordResetEmail: jest.fn(),
    } as any;
    const svc = new AuthService(
      prisma,
      { sign: jest.fn() } as any,
      {} as any,
      { log: jest.fn() } as any,
      mail,
      new RateLimitService(),
    );

    const res = await svc.forgotPassword('missing@example.com', '1.2.3.4');
    expect(res.ok).toBe(true);
    expect(res.message).toContain('If an account with that email exists');
    expect(mail.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('rejects expired or already-used reset tokens and enforces single-use', async () => {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const prismaExpired = {
      passwordResetToken: {
        findUnique: jest.fn().mockResolvedValue({
          id: 't1',
          userId: 'u1',
          tokenHash,
          expiresAt: new Date(Date.now() - 60_000),
          usedAt: null,
          user: { id: 'u1', isActive: true, passwordHash: 'hash' },
        }),
      },
    } as any;

    const svcExpired = new AuthService(
      prismaExpired,
      {} as any,
      {} as any,
      { log: jest.fn() } as any,
      {} as any,
      new RateLimitService(),
    );

    await expect(
      svcExpired.resetPassword({
        token: rawToken,
        newPassword: 'StrongPassword@123',
        confirmPassword: 'StrongPassword@123',
      }),
    ).rejects.toThrow(BadRequestException);

    const prismaUsed = {
      passwordResetToken: {
        findUnique: jest.fn().mockResolvedValue({
          id: 't2',
          userId: 'u1',
          tokenHash,
          expiresAt: new Date(Date.now() + 60_000),
          usedAt: new Date(),
          user: { id: 'u1', isActive: true, passwordHash: 'hash' },
        }),
      },
    } as any;

    const svcUsed = new AuthService(
      prismaUsed,
      {} as any,
      {} as any,
      { log: jest.fn() } as any,
      {} as any,
      new RateLimitService(),
    );

    await expect(
      svcUsed.resetPassword({
        token: rawToken,
        newPassword: 'StrongPassword@123',
        confirmPassword: 'StrongPassword@123',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('handles SMTP unconfigured gracefully without throwing', async () => {
    const prevHost = process.env.SMTP_HOST;
    delete process.env.SMTP_HOST;
    const mail = new MailService();
    const res = await mail.sendPasswordResetEmail({
      to: 'user@example.com',
      fullName: 'Test User',
      resetUrl: 'https://mastec.store/reset-password?token=abc',
    });
    expect(res).toEqual({ sent: false, reason: 'SMTP_NOT_CONFIGURED' });
    if (prevHost !== undefined) process.env.SMTP_HOST = prevHost;
  });

  it('changePassword verifies current password, rejects reuse, hashes with bcrypt, and increments tokenVersion', async () => {
    const currentHash = await bcrypt.hash('OldPassword@123', 10);
    const auditLog = jest.fn();
    let updatedData: any = null;

    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'u1',
          email: 'admin@mastec.store',
          fullName: 'Admin',
          companyId: 'c1',
          isSuperAdmin: false,
          isActive: true,
          tokenVersion: 1,
          passwordHash: currentHash,
          role: { id: 'r1', name: 'COMPANY_ADMIN', permissions: [] },
          company: { id: 'c1', code: 'MAS-01', name: 'MasTec', stateCode: '29', currency: 'INR', status: 'ACTIVE' },
        }),
      },
      $transaction: jest.fn(async (cb) => {
        const tx = {
          passwordResetToken: { updateMany: jest.fn() },
          user: {
            update: jest.fn(async (args) => {
              updatedData = args.data;
              return {
                id: 'u1',
                email: 'admin@mastec.store',
                fullName: 'Admin',
                companyId: 'c1',
                isSuperAdmin: false,
                mustChangePassword: false,
                tokenVersion: 2,
                role: { id: 'r1', name: 'COMPANY_ADMIN', permissions: [] },
                company: { id: 'c1', code: 'MAS-01', name: 'MasTec', stateCode: '29', currency: 'INR', status: 'ACTIVE' },
              };
            }),
          },
        };
        return cb(tx);
      }),
    } as any;

    const svc = new AuthService(
      prisma,
      { sign: jest.fn().mockReturnValue('new-jwt') } as any,
      {} as any,
      { log: auditLog } as any,
      {} as any,
      new RateLimitService(),
    );

    await expect(
      svc.changePassword('u1', {
        currentPassword: 'WrongPassword@123',
        newPassword: 'NewPassword@1234',
        confirmPassword: 'NewPassword@1234',
      }),
    ).rejects.toThrow(UnauthorizedException);

    await expect(
      svc.changePassword('u1', {
        currentPassword: 'OldPassword@123',
        newPassword: 'OldPassword@123',
        confirmPassword: 'OldPassword@123',
      }),
    ).rejects.toThrow(BadRequestException);

    const res = await svc.changePassword('u1', {
      currentPassword: 'OldPassword@123',
      newPassword: 'NewStrongPass@123',
      confirmPassword: 'NewStrongPass@123',
    });

    expect(res.ok).toBe(true);
    expect(res.accessToken).toBe('new-jwt');
    expect(updatedData.tokenVersion).toEqual({ increment: 1 });
    expect(await bcrypt.compare('NewStrongPass@123', updatedData.passwordHash)).toBe(true);
    expect(auditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'PASSWORD_CHANGED', entityId: 'u1' }),
      expect.anything(),
    );
  });

  it('enforces company isolation, prevents self-reset, and audits admin password resets without logging secrets', async () => {
    const auditLog = jest.fn();
    const prisma = {
      user: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn(async (cb) =>
        cb({
          passwordResetToken: { updateMany: jest.fn() },
          user: { update: jest.fn() },
        }),
      ),
    } as any;

    const companySvc = new CompanyService(prisma, { log: auditLog } as any);

    await expect(
      companySvc.resetTeamMemberPassword('c1', 'admin-1', false, 'admin-1', {
        mode: 'generate',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      companySvc.resetTeamMemberPassword('c1', 'admin-1', false, 'other-company-user', {
        mode: 'generate',
      }),
    ).rejects.toThrow(NotFoundException);

    prisma.user.findFirst.mockResolvedValue({
      id: 'staff-1',
      email: 'staff@mastec.store',
      companyId: 'c1',
      isSuperAdmin: true,
    });

    await expect(
      companySvc.resetTeamMemberPassword('c1', 'admin-1', false, 'staff-1', {
        mode: 'generate',
      }),
    ).rejects.toThrow(ForbiddenException);

    prisma.user.findFirst.mockResolvedValue({
      id: 'staff-2',
      email: 'staff2@mastec.store',
      companyId: 'c1',
      isSuperAdmin: false,
    });

    const okRes = await companySvc.resetTeamMemberPassword('c1', 'admin-1', false, 'staff-2', {
      mode: 'generate',
      requireChangeOnLogin: true,
    });

    expect(okRes.ok).toBe(true);
    expect(okRes.temporaryPassword).toBeTruthy();
    expect(okRes.temporaryPassword!.length).toBeGreaterThanOrEqual(12);
    expect(auditLog).toHaveBeenCalled();
    const loggedPayload = JSON.stringify(auditLog.mock.calls[0][0]);
    expect(loggedPayload).not.toContain(okRes.temporaryPassword!);
  });
});
