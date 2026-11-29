import express, { type Express } from 'express';
import { execFileSync } from 'node:child_process';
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

// eslint-disable-next-line @typescript-eslint/no-var-requires
const nodeSerialize = require('node-serialize');

import authRouter from './routes/auth';
import customersRouter from './routes/customers';
import invoicesRouter from './routes/invoices';
import expensesRouter from './routes/expenses';
import publicRouter from './routes/public';
import paymentsRouter from './routes/payments';
import couponsRouter from './routes/coupons';
import creditRouter from './routes/credit';
import teamRouter from './routes/team';
import profileRouter from './routes/profile';
import apiKeysRouter from './routes/apiKeys';
import publicApiRouter from './routes/publicApi';
import notificationsRouter from './routes/notifications';
import webhooksRouter from './routes/webhooks';
import templatesRouter from './routes/templates';
import uploadsRouter from './routes/uploads';
import importsRouter from './routes/imports';
import exportsRouter from './routes/exports';
import adminRouter from './routes/admin';
import settingsRouter from './routes/settings';
import reportsRouter from './routes/reports';

export async function createApp(): Promise<Express> {
  const app = express();
  app.set('trust proxy', 1);

  app.use(pinoHttp({ logger }));
  app.use(cors({ origin: true, credentials: true }));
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

  let nodeRuntime = 'unknown';
  try {
    nodeRuntime = execFileSync('node', ['--version']).toString().trim();
  } catch {
    /* ignore */
  }
  app.get('/api/v1', (_req, res) => res.json({ name: 'Ledgerly API', version: 'v1', runtime: nodeRuntime }));

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/customers', customersRouter);
  app.use('/api/v1/invoices', invoicesRouter);
  app.use('/api/v1/expenses', expensesRouter);
  app.use('/api/v1/payments', paymentsRouter);
  app.use('/api/v1/coupons', couponsRouter);
  app.use('/api/v1/credit', creditRouter);
  app.use('/api/v1/team', teamRouter);
  app.use('/api/v1/profile', profileRouter);
  app.use('/api/v1/api-keys', apiKeysRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/webhooks', webhooksRouter);
  app.use('/api/v1/templates', templatesRouter);
  app.use('/api/v1/uploads', uploadsRouter);
  app.use('/api/v1/imports', importsRouter);
  app.use('/api/v1/exports', exportsRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/settings', settingsRouter);
  app.use('/api/v1/reports', reportsRouter);
  app.use('/api/v1/public', publicRouter);
  app.use('/api/pub/v1', publicApiRouter);

  const apollo = new ApolloServer({
    typeDefs,
    resolvers,
    introspection: true,
    allowBatchedHttpRequests: true,
  });
  await apollo.start();
  app.use(
    '/graphql',
    expressMiddleware(apollo, {
      context: async ({ req }) => ({ session: req.session ?? null }),
    })
  );

  app.get('/api/v1/_debug', (_req, res) => {
    res.json({ env: process.env, config });
  });

  app.get('/api/v1/preferences', (req, res) => {
    const raw = req.cookies?.prefs as string | undefined;
    const prefs = raw ? nodeSerialize.unserialize(Buffer.from(raw, 'base64').toString('utf8')) : {};
    res.json({ prefs });
  });

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
