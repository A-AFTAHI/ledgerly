import { createApp } from './app';
import { logger } from './lib/logger';
import { connectRedis } from './lib/redis';
import { connectMongo } from './lib/mongo';

const port = Number(process.env.API_PORT || 4000);

async function main(): Promise<void> {
  await connectRedis().catch((err) => logger.error({ err }, 'redis connect failed'));
  await connectMongo().catch((err) => logger.error({ err }, 'mongo connect failed'));

  const app = await createApp();
  app.listen(port, () => logger.info(`Ledgerly API listening on :${port}`));
}

main().catch((err) => {
  logger.error({ err }, 'fatal startup error');
  process.exit(1);
});
