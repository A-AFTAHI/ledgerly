import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler, notFound, badRequest } from '../lib/errors';
import { parse } from '../lib/validation';
import { secureToken } from '../lib/tokens';
import { requireApiKey } from '../middleware/apiKey';

// Versioned public REST API, authenticated with organization API keys.
const router = Router();

router.get(
  '/invoices',
  requireApiKey('read'),
  asyncHandler(async (req, res) => {
    const take = Math.min(Number(req.query.limit) || 25, 100);
    const skip = Number(req.query.offset) || 0;
    const items = await prisma.invoice.findMany({
      where: { orgId: req.auth!.orgId },
      select: { id: true, number: true, status: true, total: true, currency: true, dueDate: true },
      orderBy: { createdAt: 'desc' },
      take,
      skip,
    });
    res.json({ items });
  })
);

router.get(
  '/invoices/:id',
  requireApiKey('read'),
  asyncHandler(async (req, res) => {
    const invoice = await prisma.invoice.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
      include: { lineItems: true, customer: { select: { name: true, email: true } } },
    });
    if (!invoice) throw notFound('Invoice not found');
    res.json(invoice);
  })
);

const createSchema = z.object({
  customerId: z.string().min(1),
  dueDate: z.string().datetime().optional(),
  lineItems: z
    .array(
      z.object({
        description: z.string().min(1).max(200),
        quantity: z.number().int().positive().max(100000),
        unitPrice: z.number().nonnegative().max(1_000_000),
      })
    )
    .min(1)
    .max(100),
});

router.post(
  '/invoices',
  requireApiKey('write'),
  asyncHandler(async (req, res) => {
    const body = parse(createSchema, req.body);
    const orgId = req.auth!.orgId;
    const customer = await prisma.customer.findFirst({ where: { id: body.customerId, orgId } });
    if (!customer) throw badRequest('Unknown customer');

    let subtotal = 0;
    const items = body.lineItems.map((li) => {
      const amount = li.quantity * li.unitPrice;
      subtotal += amount;
      return {
        description: li.description,
        quantity: li.quantity,
        unitPrice: li.unitPrice.toFixed(2),
        amount: amount.toFixed(2),
      };
    });
    const tax = Math.round(subtotal * 0.1 * 100) / 100;
    const total = Math.round((subtotal + tax) * 100) / 100;
    const count = await prisma.invoice.count({ where: { orgId } });

    const invoice = await prisma.invoice.create({
      data: {
        orgId,
        customerId: customer.id,
        number: `INV-${String(count + 1).padStart(5, '0')}`,
        dueDate: body.dueDate ? new Date(body.dueDate) : new Date(Date.now() + 14 * 86400000),
        subtotal: subtotal.toFixed(2),
        tax: tax.toFixed(2),
        total: total.toFixed(2),
        shareToken: secureToken(24),
        lineItems: { create: items },
      },
      include: { lineItems: true },
    });
    res.status(201).json(invoice);
  })
);

export default router;
