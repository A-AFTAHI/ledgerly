import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler, notFound, badRequest } from '../lib/errors';
import { parse } from '../lib/validation';
import { requireAuth } from '../middleware/auth';
import { requireMinRole } from '../middleware/rbac';

const router = Router();
router.use(requireAuth);

const couponSchema = z.object({
  code: z.string().min(3).max(40),
  discountType: z.enum(['percent', 'amount']),
  discountValue: z.number().positive().max(100000),
  maxRedemptions: z.number().int().positive().max(100000).optional(),
  expiresAt: z.string().datetime().optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await prisma.coupon.findMany({
      where: { orgId: req.auth!.orgId },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ items });
  })
);

router.post(
  '/',
  requireMinRole('admin'),
  asyncHandler(async (req, res) => {
    const body = parse(couponSchema, req.body);
    const existing = await prisma.coupon.findUnique({ where: { code: body.code } });
    if (existing) throw badRequest('Coupon code already exists');
    const coupon = await prisma.coupon.create({
      data: {
        orgId: req.auth!.orgId,
        code: body.code,
        discountType: body.discountType,
        discountValue: body.discountValue.toFixed(2),
        maxRedemptions: body.maxRedemptions,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      },
    });
    res.status(201).json(coupon);
  })
);

router.post(
  '/redeem',
  asyncHandler(async (req, res) => {
    const { code } = parse(z.object({ code: z.string().min(1).max(40) }), req.body);
    const orgId = req.auth!.orgId;
    const coupon = await prisma.coupon.findUnique({ where: { code } });
    if (!coupon || coupon.orgId !== orgId) throw notFound('Coupon not found');
    if (coupon.expiresAt && coupon.expiresAt < new Date()) throw badRequest('Coupon has expired');

    // Atomically claim one redemption, honoring the redemption cap in the same statement.
    const claim = await prisma.coupon.updateMany({
      where: {
        id: coupon.id,
        ...(coupon.maxRedemptions !== null
          ? { timesRedeemed: { lt: coupon.maxRedemptions } }
          : {}),
      },
      data: { timesRedeemed: { increment: 1 } },
    });
    if (claim.count === 0) throw badRequest('Coupon redemption limit reached');

    const amount = Number(coupon.discountValue);
    await prisma.$transaction([
      prisma.creditTransaction.create({
        data: { orgId, amount: amount.toFixed(2), reason: `Coupon ${coupon.code}` },
      }),
      prisma.organization.update({
        where: { id: orgId },
        data: { creditBalance: { increment: amount } },
      }),
    ]);
    res.json({ ok: true, credited: amount });
  })
);

router.delete(
  '/:id',
  requireMinRole('admin'),
  asyncHandler(async (req, res) => {
    const existing = await prisma.coupon.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
    });
    if (!existing) throw notFound('Coupon not found');
    await prisma.coupon.delete({ where: { id: existing.id } });
    res.status(204).end();
  })
);

export default router;
