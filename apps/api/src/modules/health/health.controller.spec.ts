import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller';
import { getJwtSecret } from '../auth/jwt-secret';

describe('HealthController & Production Security', () => {
  it('returns ok status when database is reachable and redis is not configured', async () => {
    const prevRedis = process.env.REDIS_URL;
    delete process.env.REDIS_URL;

    const mockPrisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
      user: { findFirst: jest.fn().mockResolvedValue(null) },
      interiorProject: { count: jest.fn().mockResolvedValue(0) },
    } as any;

    const controller = new HealthController(mockPrisma);
    const result = await controller.checkHealth();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('buildtrack-api');
    expect(result.checks).toEqual({
      database: 'up',
      schema: 'ready',
      redis: 'not_configured_db_fallback',
      migration: 'not_run',
    });

    if (prevRedis !== undefined) {
      process.env.REDIS_URL = prevRedis;
    }
  });

  it('throws 503 degraded without leaking secrets when database is unreachable', async () => {
    const mockPrisma = {
      $queryRaw: jest.fn().mockRejectedValue(new Error('postgresql://secret:pass@host:5432/db')),
    } as any;

    const controller = new HealthController(mockPrisma);

    await expect(controller.checkApiHealth()).rejects.toThrow(ServiceUnavailableException);
    try {
      await controller.checkApiHealth();
    } catch (err: any) {
      const response = err.getResponse();
      expect(response.status).toBe('degraded');
      expect(response.checks.database).toBe('down');
      expect(JSON.stringify(response)).not.toContain('secret:pass');
    }
  });

  it('enforces a strong JWT_SECRET in production mode', () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;

    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;
    expect(() => getJwtSecret()).toThrow(/JWT_SECRET/);

    process.env.JWT_SECRET = 'short';
    expect(() => getJwtSecret()).toThrow(/JWT_SECRET/);

    process.env.JWT_SECRET = 'a-very-strong-production-secret-key-32-chars';
    expect(getJwtSecret()).toBe('a-very-strong-production-secret-key-32-chars');

    process.env.NODE_ENV = prevNodeEnv;
    if (prevSecret !== undefined) {
      process.env.JWT_SECRET = prevSecret;
    } else {
      delete process.env.JWT_SECRET;
    }
  });
});
