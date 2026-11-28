import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';

import { config } from './config';
import { logger } from './lib/logger';
import { typeDefs, resolvers } from './graphql/schema';
import { prisma } from './lib/prisma';
import { redis } from './lib/redis';
import { mongo } from './lib/mongo';
import { loadAuth } from './middleware/auth';
import { notFoundHandler, errorHandler } from './middleware/errorHandler';

import authRouter from './routes/auth';
import customersRouter from './routes/customers';
import invoicesRouter from './routes/invoices';
import expensesRouter from './routes/expenses';
import publicRouter from './routes/public';

export async function createApp(): Promise<Express> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(pinoHttp({ logger }));
  app.use(helmet());
  app.use(cors({ origin: config.appUrl, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser(config.sessionSecret));
  app.use(loadAuth);

  app.get('/api/v1/health', async (_req, res) => {
    const services: Record<string, string> = { postgres: 'unknown', redis: 'unknown', mongo: 'unknown' };
    try {
      await prisma.$queryRaw`SELECT 1`;
      services.postgres = 'up';
    } catch {
      services.postgres = 'down';
    }
    try {
      await redis.ping();
      services.redis = 'up';
    } catch {
      services.redis = 'down';
    }
    try {
      await mongo.db().command({ ping: 1 });
      services.mongo = 'up';
    } catch {
      services.mongo = 'down';
    }
    res.json({ status: 'ok', services });
  });

  app.get('/api/v1', (_req, res) => res.json({ name: 'Ledgerly API', version: 'v1' }));

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/customers', customersRouter);
  app.use('/api/v1/invoices', invoicesRouter);
  app.use('/api/v1/expenses', expensesRouter);
  app.use('/api/v1/public', publicRouter);

  const apollo = new ApolloServer({ typeDefs, resolvers });
  await apollo.start();
  app.use(
    '/graphql',
    expressMiddleware(apollo, {
      context: async ({ req }) => ({ session: req.session ?? null }),
    })
  );

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
