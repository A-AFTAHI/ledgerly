import type { Request, Response, NextFunction } from 'express';
import { logger } from '../lib/logger';
import { config } from '../config';
import { AppError } from '../lib/errors';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: 'not_found', message: 'Not found' });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  const appErr = err as AppError;
  const status = typeof appErr?.status === 'number' ? appErr.status : 500;
  if (status >= 500) {
    logger.error({ err }, 'request error');
  }
  const message =
    status >= 500 && config.isProd ? 'Internal server error' : appErr?.message || 'Error';
  res.status(status).json({ error: appErr?.code || 'error', message });
}
