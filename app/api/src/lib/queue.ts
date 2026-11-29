import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { config } from '../config';

const connection = new IORedis(config.redisUrl, { maxRetriesPerRequest: null });

export const jobQueue = new Queue('ledgerly', { connection });

export type JobName =
  | 'send_email'
  | 'send_custom'
  | 'password_reset_email'
  | 'generate_invoice_pdf'
  | 'import_invoices';

export async function enqueue(name: JobName, data: Record<string, unknown>): Promise<void> {
  await jobQueue.add(name, data, {
    removeOnComplete: 1000,
    removeOnFail: 1000,
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
  });
}
