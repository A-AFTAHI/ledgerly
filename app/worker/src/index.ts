import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import { logger } from './lib/logger';
import { handleEmailJob } from './jobs/email';

const connection = new IORedis(process.env.REDIS_URL || 'redis://redis:6379', {
  maxRetriesPerRequest: null,
});

const worker = new Worker(
  'ledgerly',
  async (job) => {
    logger.info({ job: job.name, id: job.id }, 'processing job');
    await handleEmailJob(job.name, job.data || {});
    return { ok: true };
  },
  { connection }
);

worker.on('ready', () => logger.info('worker ready'));
worker.on('completed', (job) => logger.info({ id: job.id, name: job.name }, 'job completed'));
worker.on('failed', (job, err) => logger.error({ id: job?.id, err }, 'job failed'));
worker.on('error', (err) => logger.error({ err }, 'worker error'));

logger.info('Ledgerly worker started');
