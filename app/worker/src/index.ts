import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import pino from 'pino';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

const connection = new IORedis(process.env.REDIS_URL || 'redis://redis:6379', {
  maxRetriesPerRequest: null,
});

const worker = new Worker(
  'ledgerly',
  async (job) => {
    logger.info({ job: job.name, id: job.id }, 'processing job');
    return { ok: true };
  },
  { connection }
);

worker.on('ready', () => logger.info('worker ready'));
worker.on('failed', (job, err) => logger.error({ id: job?.id, err }, 'job failed'));
worker.on('error', (err) => logger.error({ err }, 'worker error'));

logger.info('Ledgerly worker started');
