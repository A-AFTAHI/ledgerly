import type { Request, Response, NextFunction } from 'express';
import { redis } from '../lib/redis';
import { tooManyRequests } from '../lib/errors';

interface RateLimitOptions {
  windowSec: number;
  max: number;
  prefix: string;
}

export function rateLimit({ windowSec, max, prefix }: RateLimitOptions) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.ip || 'unknown';
      const key = `rl:${prefix}:${id}`;
      const count = await redis.incr(key);
      if (count === 1) {
        await redis.expire(key, windowSec);
      }
      if (count > max) {
        return next(tooManyRequests());
      }
      next();
    } catch {
      // Fail open on limiter errors rather than blocking legitimate traffic.
      next();
    }
  };
}
