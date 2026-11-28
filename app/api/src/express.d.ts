import 'express';
import type { SessionData } from './lib/session';

declare global {
  namespace Express {
    interface Request {
      sessionId?: string;
      session?: SessionData | null;
      auth?: { userId: string; orgId: string; role: string };
      apiScopes?: string[];
    }
  }
}
