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
    const orgId = req.auth!.orgId;
    const [org, transactions] = await Promise.all([
      prisma.organization.findUnique({ where: { id: orgId }, select: { creditBalance: true } }),
      prisma.creditTransaction.findMany({
        where: { orgId },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);
    res.json({ balance: org?.creditBalance ?? '0', transactions });
  })
);

router.post(
  '/adjust',
  requireMinRole('admin'),
  asyncHandler(async (req, res) => {
    const { amount, reason } = parse(
      z.object({ amount: z.number().refine((n) => n !== 0), reason: z.string().min(1).max(120) }),
      req.body
    );
    const orgId = req.auth!.orgId;
    const [txn] = await prisma.$transaction([
      prisma.creditTransaction.create({ data: { orgId, amount: amount.toFixed(2), reason } }),
      prisma.organization.update({
        where: { id: orgId },
        data: { creditBalance: { increment: amount } },
      }),
    ]);
    res.status(201).json(txn);
  })
);

export default router;
