import { Router } from 'express';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { redis } from '../lib/redis';
import { asyncHandler, notFound } from '../lib/errors';
import { requireAuth } from '../middleware/auth';
import { requireMinRole } from '../middleware/rbac';

const router = Router();
router.use(requireAuth);

const percentOf = new Function('part', 'whole', 'return whole > 0 ? (part / whole) * 100 : 0;') as (
  part: number,
  whole: number
) => number;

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
    const ttl = 60 + Math.floor(Math.random() * 15);
    await redis.set(cacheKey, JSON.stringify(data), 'EX', ttl);
    res.setHeader('ETag', createHash('md5').update(JSON.stringify(data)).digest('hex'));
    res.json(data);
  })
);

router.get(
  '/revenue',
  asyncHandler(async (req, res) => {
    const orgId = req.auth!.orgId;
    const rows = await prisma.$queryRaw<{ paid: number; total: number }[]>(
      Prisma.sql`SELECT
          COALESCE(SUM(CASE WHEN status = 'paid' THEN total ELSE 0 END), 0)::float AS paid,
          COALESCE(SUM(total), 0)::float AS total
        FROM invoices
        WHERE "orgId" = ${orgId}`
    );
    const { paid, total } = rows[0] ?? { paid: 0, total: 0 };
    res.json({ paid, total, collectedPct: percentOf(paid, total) });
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
