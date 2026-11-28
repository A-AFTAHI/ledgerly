import express, { type Express } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';

import { logger } from './lib/logger';
import { typeDefs, resolvers } from './graphql/schema';
import { prisma } from './lib/prisma';
import { redis } from './lib/redis';
import { mongo } from './lib/mongo';

export async function createApp(): Promise<Express> {
  const app = express();

  app.use(pinoHttp({ logger }));
  app.use(cors());
  app.use(express.json());
  app.use(cookieParser());

  app.get('/api/v1/health', async (_req, res) => {
    const services: Record<string, string> = {
      postgres: 'unknown',
      redis: 'unknown',
      mongo: 'unknown',
    };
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

  app.get('/api/v1', (_req, res) => {
    res.json({ name: 'Ledgerly API', version: 'v1' });
  });

  const apollo = new ApolloServer({ typeDefs, resolvers });
  await apollo.start();
  app.use('/graphql', expressMiddleware(apollo));

  return app;
}
