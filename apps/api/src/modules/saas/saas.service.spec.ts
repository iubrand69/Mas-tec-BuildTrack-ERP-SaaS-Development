import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { SaasService } from './saas.service';

describe('SaasService — Approval & Payment Gated Subscriptions', () => {
  const makeService = () => {
    const prisma: any = {
      company: {
        findUnique: jest.fn().mockResolvedValue({ id: 'comp-1', name: 'Test Co' }),
        update: jest.fn().mockResolvedValue({ id: 'comp-1', status: 'ACTIVE' }),
      },
      saasPlan: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'plan-1',
          name: 'Growth',
          trialDays: 14,
          storageLimitMb: 5120,
          requiresApproval: true,
          requiresPayment: true,
        }),
      },
      saasSubscription: {
        create: jest.fn().mockImplementation(({ data }) =>
          Promise.resolve({ id: 'sub-1', createdAt: new Date(), ...data }),
        ),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        update: jest.fn().mockImplementation(({ data }) =>
          Promise.resolve({ id: 'sub-1', companyId: 'comp-1', planId: 'plan-1', ...data }),
        ),
      },
      saasPaymentRecord: {
        create: jest.fn().mockImplementation(({ data }) =>
          Promise.resolve({ id: 'pay-1', ...data }),
        ),
        findMany: jest.fn().mockResolvedValue([]),
      },
      saasSupportRequest: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      saasNotification: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const audit: any = { log: jest.fn().mockResolvedValue(undefined) };
    return { service: new SaasService(prisma, audit), prisma };
  };

  it('creates subscription as PENDING_APPROVAL when approval & payment are required', async () => {
    const { service } = makeService();
    const sub = await service.createSubscription('admin-1', {
      companyId: 'comp-1',
      planId: 'plan-1',
      billingCycle: 'QUARTERLY',
    });
    expect(sub.status).toBe('PENDING_APPROVAL');
    expect(sub.startsAt).toBeNull();
  });

  it('rejects activating subscription before approval and payment verification', async () => {
    const { service, prisma } = makeService();
    prisma.saasSubscription.findUnique.mockResolvedValue({
      id: 'sub-1',
      companyId: 'comp-1',
      planId: 'plan-1',
      billingCycle: 'ANNUAL',
      status: 'PENDING_APPROVAL',
      approvalRequired: true,
      paymentRequired: true,
      approvedAt: null,
      paymentVerifiedAt: null,
      createdAt: new Date(),
    });

    await expect(
      service.updateSubscription('admin-1', 'sub-1', { status: 'ACTIVE' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('transitions to PENDING_PAYMENT on approval when payment is still unverified, then ACTIVE on verified payment', async () => {
    const { service, prisma } = makeService();
    prisma.saasSubscription.findUnique.mockResolvedValueOnce({
      id: 'sub-1',
      companyId: 'comp-1',
      planId: 'plan-1',
      billingCycle: 'HALF_YEARLY',
      status: 'PENDING_APPROVAL',
      approvalRequired: true,
      paymentRequired: true,
      approvedAt: null,
      paymentVerifiedAt: null,
    });

    const afterApprove = await service.approveSubscription('admin-1', 'sub-1');
    expect(afterApprove.status).toBe('PENDING_PAYMENT');

    prisma.saasSubscription.findUnique.mockResolvedValue({
      id: 'sub-1',
      companyId: 'comp-1',
      planId: 'plan-1',
      billingCycle: 'HALF_YEARLY',
      status: 'PENDING_PAYMENT',
      approvalRequired: true,
      paymentRequired: true,
      approvedAt: new Date(),
      paymentVerifiedAt: null,
      startsAt: null,
      endsAt: null,
    });

    await service.createPayment('admin-1', {
      subscriptionId: 'sub-1',
      amount: 26999,
      status: 'VERIFIED',
      referenceNo: 'UTR12345',
    });

    const lastUpdateCall = prisma.saasSubscription.update.mock.calls.at(-1)[0];
    expect(lastUpdateCall.data.status).toBe('ACTIVE');
    expect(lastUpdateCall.data.endsAt).toBeInstanceOf(Date);
  });

  it('returns empty arrays cleanly for subscriptions, payments, support, and notifications when no records exist', async () => {
    const { service } = makeService();
    await expect(service.listSubscriptions()).resolves.toEqual([]);
    await expect(service.listPayments()).resolves.toEqual([]);
    await expect(service.listSupportRequests()).resolves.toEqual([]);
    await expect(service.listNotifications('SAAS_ADMIN')).resolves.toEqual([]);
  });

  it('blocks non-super-admin users from SaaS Admin routes via PermissionsGuard', () => {
    const reflector: any = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValueOnce(true)
        .mockReturnValueOnce(undefined),
    };
    const guard = new PermissionsGuard(reflector);
    const ctx: any = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user: { userId: 'u1', companyId: 'comp-1', isSuperAdmin: false, permissions: ['COMPANY_SETTINGS_READ'] },
        }),
      }),
    };
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});
