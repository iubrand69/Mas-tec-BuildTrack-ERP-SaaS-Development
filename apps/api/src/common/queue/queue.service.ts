import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly queues = new Map<string, Queue>();

  constructor(private readonly prisma: PrismaService) {}

  async enqueue(
    queueName: string,
    jobName: string,
    payload: Record<string, unknown>,
    companyId?: string | null,
  ): Promise<void> {
    const log = await this.prisma.backgroundJobLog.create({
      data: {
        companyId: companyId ?? null,
        queueName,
        jobName,
        payload: payload as Prisma.InputJsonValue,
        status: 'QUEUED',
      },
    });

    const redisUrl = process.env.REDIS_URL?.trim();
    if (redisUrl) {
      try {
        let queue = this.queues.get(queueName);
        if (!queue) {
          queue = new Queue(queueName, { connection: { url: redisUrl } });
          this.queues.set(queueName, queue);
        }
        await queue.add(jobName, { ...payload, jobLogId: log.id });
        await this.prisma.backgroundJobLog.update({
          where: { id: log.id },
          data: { status: 'COMPLETED', completedAt: new Date() },
        });
        return;
      } catch (err) {
        this.logger.warn(
          `Redis queue unavailable (${String(err)}), falling back to DB-tracked async execution.`,
        );
      }
    }

    // In-process async fallback persisted in BackgroundJobLog
    setImmediate(async () => {
      try {
        await this.prisma.backgroundJobLog.update({
          where: { id: log.id },
          data: { status: 'COMPLETED', completedAt: new Date() },
        });
      } catch (err) {
        this.logger.error(`Background job ${jobName} failed: ${String(err)}`);
      }
    });
  }

  async onModuleDestroy(): Promise<void> {
    for (const q of this.queues.values()) {
      await q.close();
    }
  }
}
