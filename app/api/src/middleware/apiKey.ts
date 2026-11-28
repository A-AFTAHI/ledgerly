import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';
import { unauthorized, forbidden } from '../lib/errors';

function extractKey(req: Request): string {
  const header = req.header('authorization') || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return (req.header('x-api-key') || '').trim();
}

export function requireApiKey(requiredScope?: 'read' | 'write') {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const key = extractKey(req);
      if (!key) return next(unauthorized('API key required'));

      const prefix = key.slice(0, 12);
      const rec = await prisma.apiKey.findFirst({ where: { prefix, revokedAt: null } });
      if (!rec) return next(unauthorized('Invalid API key'));

      const ok = await bcrypt.compare(key, rec.keyHash);
      if (!ok) return next(unauthorized('Invalid API key'));

      const scopes = rec.scopes.split(',').map((s) => s.trim());
      if (requiredScope && !scopes.includes(requiredScope)) {
        return next(forbidden('API key is missing the required scope'));
      }

      await prisma.apiKey.update({ where: { id: rec.id }, data: { lastUsedAt: new Date() } });
      req.auth = { userId: rec.createdById || '', orgId: rec.orgId, role: 'api' };
      req.apiScopes = scopes;
      next();
    } catch (err) {
      next(err);
    }
  };
}
