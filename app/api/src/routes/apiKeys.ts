import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { prisma } from '../lib/prisma';
import { asyncHandler, notFound } from '../lib/errors';
import { parse } from '../lib/validation';
import { requireAuth } from '../middleware/auth';
import { requireMinRole } from '../middleware/rbac';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await prisma.apiKey.findMany({
      where: { orgId: req.auth!.orgId },
      select: {
        id: true,
        name: true,
        prefix: true,
        scopes: true,
        lastUsedAt: true,
        revokedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ items });
  })
);

router.post(
  '/',
  requireMinRole('admin'),
  asyncHandler(async (req, res) => {
    const { name, scopes } = parse(
      z.object({
        name: z.string().min(1).max(40),
        scopes: z.array(z.enum(['read', 'write'])).min(1).default(['read']),
      }),
      req.body
    );
    const raw = `lgk_${randomBytes(24).toString('hex')}`;
    const key = await prisma.apiKey.create({
      data: {
        orgId: req.auth!.orgId,
        name,
        prefix: raw.slice(0, 12),
        keyHash: await bcrypt.hash(raw, 10),
        scopes: scopes.join(','),
        createdById: req.auth!.userId,
      },
      select: { id: true, name: true, prefix: true, scopes: true, createdAt: true },
    });
    // The full key is shown only once, at creation time.
    res.status(201).json({ ...key, key: raw });
  })
);

router.delete(
  '/:id',
  requireMinRole('admin'),
  asyncHandler(async (req, res) => {
    const existing = await prisma.apiKey.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
    });
    if (!existing) throw notFound('API key not found');
    await prisma.apiKey.update({ where: { id: existing.id }, data: { revokedAt: new Date() } });
    res.status(204).end();
  })
);

export default router;
