import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/errors';
import { parse } from '../lib/validation';
import { requireAuth } from '../middleware/auth';
import { requireMinRole } from '../middleware/rbac';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await prisma.emailTemplate.findMany({
      where: { orgId: req.auth!.orgId },
      orderBy: { key: 'asc' },
    });
    res.json({ items });
  })
);

router.put(
  '/:key',
  requireMinRole('admin'),
  asyncHandler(async (req, res) => {
    const { subject, body } = parse(
      z.object({ subject: z.string().min(1).max(200), body: z.string().min(1).max(10000) }),
      req.body
    );
    const orgId = req.auth!.orgId;
    const key = req.params.key;
    const template = await prisma.emailTemplate.upsert({
      where: { orgId_key: { orgId, key } },
      create: { orgId, key, subject, body },
      update: { subject, body },
    });
    res.json(template);
  })
);

export default router;
