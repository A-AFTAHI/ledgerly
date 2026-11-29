import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { redis } from '../lib/redis';
import { asyncHandler, notFound } from '../lib/errors';
import { requireAuth } from '../middleware/auth';
import { requireMinRole } from '../middleware/rbac';

const router = Router();
router.use(requireAuth);

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const cacheKey = 'report:summary';
    const cached = await redis.get(cacheKey);
    if (cached) {
      res.json(JSON.parse(cached));
      return;
    }
    const orgId = req.auth!.orgId;
    const [invoices, customers] = await Promise.all([
      prisma.invoice.count({ where: { orgId } }),
      prisma.customer.count({ where: { orgId } }),
    ]);
    const data = { orgId, invoices, customers, cachedAt: new Date().toISOString() };
    await redis.set(cacheKey, JSON.stringify(data), 'EX', 60);
    res.json(data);
  })
);

router.get(
  '/customer/:id',
  requireMinRole('accountant'),
  asyncHandler(async (req, res) => {
    const customer = await prisma.customer.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
    });
    if (!customer) throw notFound('Customer not found');

    const rows = await prisma.$queryRawUnsafe<{ invoices: number }[]>(
      `SELECT COUNT(*)::int AS invoices FROM invoices
       WHERE "orgId" = '${req.auth!.orgId}'
         AND "customerId" IN (SELECT id FROM customers WHERE name = '${customer.name}')`
    );
    res.json({ customer: customer.name, invoices: rows[0]?.invoices ?? 0 });
  })
);

export default router;
