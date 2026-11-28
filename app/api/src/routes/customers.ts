import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler, notFound } from '../lib/errors';
import { parse } from '../lib/validation';
import { requireAuth } from '../middleware/auth';
import { requireMinRole } from '../middleware/rbac';

const router = Router();
router.use(requireAuth);

const customerSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  phone: z.string().max(40).optional(),
  address: z.string().max(200).optional(),
  city: z.string().max(80).optional(),
  country: z.string().max(80).optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orgId = req.auth!.orgId;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const take = Math.min(Number(req.query.limit) || 25, 100);
    const skip = Number(req.query.offset) || 0;
    const where = {
      orgId,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' as const } },
              { email: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.customer.findMany({ where, orderBy: { createdAt: 'desc' }, take, skip }),
      prisma.customer.count({ where }),
    ]);
    res.json({ items, total });
  })
);

router.post(
  '/',
  requireMinRole('accountant'),
  asyncHandler(async (req, res) => {
    const data = parse(customerSchema, req.body);
    const customer = await prisma.customer.create({ data: { ...data, orgId: req.auth!.orgId } });
    res.status(201).json(customer);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const customer = await prisma.customer.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
    });
    if (!customer) throw notFound('Customer not found');
    res.json(customer);
  })
);

router.patch(
  '/:id',
  requireMinRole('accountant'),
  asyncHandler(async (req, res) => {
    const data = parse(customerSchema.partial(), req.body);
    const existing = await prisma.customer.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
    });
    if (!existing) throw notFound('Customer not found');
    const customer = await prisma.customer.update({ where: { id: existing.id }, data });
    res.json(customer);
  })
);

router.delete(
  '/:id',
  requireMinRole('admin'),
  asyncHandler(async (req, res) => {
    const existing = await prisma.customer.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
    });
    if (!existing) throw notFound('Customer not found');
    await prisma.customer.delete({ where: { id: existing.id } });
    res.status(204).end();
  })
);

export default router;
