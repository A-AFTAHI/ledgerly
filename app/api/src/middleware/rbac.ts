import type { Request, Response, NextFunction } from 'express';
import { forbidden } from '../lib/errors';
import { atLeast, type RoleName } from '../lib/roles';

export function requireMinRole(min: RoleName) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth || !atLeast(req.auth.role, min)) {
      return next(forbidden());
    }
    next();
  };
}
