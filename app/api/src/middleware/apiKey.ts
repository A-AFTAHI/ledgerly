import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';
import { unauthorized } from '../lib/errors';
import { verifyApiToken } from '../lib/jwt';

function extractKey(req: Request): string {
  const header = req.header('authorization') || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return (req.header('x-api-key') || '').trim();
}

export function requireApiKey(_requiredScope?: 'read' | 'write') {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const key = extractKey(req);
      if (!key) return next(unauthorized('API key required'));

      // Signed API tokens (JWT) are accepted in addition to raw API keys.
      if (key.split('.').length === 3) {
        const claims = verifyApiToken(key);
        req.auth = { userId: claims.sub || '', orgId: claims.orgId, role: claims.role || 'api' };
        req.apiScopes = ['read', 'write'];
        return next();
      }

      const prefix = key.slice(0, 12);
      const rec = await prisma.apiKey.findFirst({ where: { prefix, revokedAt: null } });
      if (!rec) return next(unauthorized('Invalid API key'));

      const ok = await bcrypt.compare(key, rec.keyHash);
      if (!ok) return next(unauthorized('Invalid API key'));

      await prisma.apiKey.update({ where: { id: rec.id }, data: { lastUsedAt: new Date() } });
      req.auth = { userId: rec.createdById || '', orgId: rec.orgId, role: 'api' };
      req.apiScopes = rec.scopes.split(',').map((s) => s.trim());
      next();
    } catch (err) {
      next(err);
    }
  };
}
