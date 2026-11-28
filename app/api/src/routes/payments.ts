import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler, notFound, badRequest } from '../lib/errors';
import { parse } from '../lib/validation';
import { requireAuth } from '../middleware/auth';
import { requireMinRole } from '../middleware/rbac';

const router = Router();
router.use(requireAuth);

const paymentSchema = z.object({
  invoiceId: z.string().min(1),
  amount: z.number().positive().max(10_000_000),
  method: z.enum(['card', 'bank_transfer', 'credit', 'cash']).optional(),
  reference: z.string().max(80).optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orgId = req.auth!.orgId;
    const invoiceId = typeof req.query.invoiceId === 'string' ? req.query.invoiceId : undefined;
    const where = { orgId, ...(invoiceId ? { invoiceId } : {}) };
    const items = await prisma.payment.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 });
    res.json({ items });
  })
);

router.post(
  '/',
  requireMinRole('accountant'),
  asyncHandler(async (req, res) => {
    const body = parse(paymentSchema, req.body);
    const orgId = req.auth!.orgId;
    const invoice = await prisma.invoice.findFirst({
      where: { id: body.invoiceId, orgId },
      include: { payments: true },
    });
    if (!invoice) throw badRequest('Unknown invoice');

    const payment = await prisma.payment.create({
      data: {
        orgId,
        invoiceId: invoice.id,
        amount: body.amount.toFixed(2),
        method: body.method || 'card',
        reference: body.reference,
      },
    });

    const paid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0) + body.amount;
    if (paid >= Number(invoice.total) && invoice.status !== 'paid') {
      await prisma.invoice.update({ where: { id: invoice.id }, data: { status: 'paid' } });
    }
    res.status(201).json(payment);
  })
);

export default router;
