import { Controller, Get, HttpCode, HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import Redis from 'ioredis';
import { PrismaService } from '../../prisma/prisma.service';

@Controller()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('health')
  @HttpCode(HttpStatus.OK)
  async checkHealth() {
    return this.buildHealthResponse();
  }

  @Get('api/v1/health')
  @HttpCode(HttpStatus.OK)
  async checkApiHealth() {
    return this.buildHealthResponse();
  }

  private async buildHealthResponse() {
    let database: 'up' | 'down' = 'down';
    let schema: 'ready' | 'missing_tables' | 'unknown' = 'unknown';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      database = 'up';
      try {
        await this.prisma.user.findFirst({ select: { id: true, themePreference: true } });
        await this.prisma.interiorProject.count();
        schema = 'ready';
      } catch {
        schema = 'missing_tables';
      }
    } catch {
      database = 'down';
    }

    let redis: 'up' | 'down' | 'not_configured_db_fallback' = 'not_configured_db_fallback';
    const redisUrl = process.env.REDIS_URL?.trim();
    if (redisUrl) {
      let client: Redis | null = null;
      try {
        client = new Redis(redisUrl, {
          connectTimeout: 1500,
          maxRetriesPerRequest: 1,
          lazyConnect: true,
        });
        await client.connect();
        const pong = await client.ping();
        redis = pong === 'PONG' ? 'up' : 'down';
      } catch {
        redis = 'down';
      } finally {
        if (client) {
          client.disconnect();
        }
      }
    }

    const payload = {
      status: database === 'up' ? 'ok' : 'degraded',
      service: 'buildtrack-api',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      checks: {
        database,
        schema,
        redis,
        migration: process.env.BUILDTRACK_MIGRATION_STATUS || 'not_run',
      },
    };

    if (database !== 'up') {
      throw new ServiceUnavailableException(payload);
    }

    return payload;
  }
}
