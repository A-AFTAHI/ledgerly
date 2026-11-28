import type { Request, Response, NextFunction } from 'express';
import { getSession } from '../lib/session';
import { unauthorized } from '../lib/errors';

export const SESSION_COOKIE = 'ledgerly_sid';

export async function loadAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const sid = req.cookies?.[SESSION_COOKIE] as string | undefined;
    const sess = await getSession(sid);
    if (sess) {
      req.sessionId = sid;
      req.session = sess;
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.session || req.session.pending2fa) {
    return next(unauthorized());
  }
  req.auth = {
    userId: req.session.userId,
    orgId: (req.header('x-org-id') as string) || req.session.orgId,
    role: req.session.role,
  };
  next();
}
