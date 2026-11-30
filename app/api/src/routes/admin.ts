import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, unauthorized, forbidden, notFound } from '../lib/errors';
import { requireAuth } from '../middleware/auth';

const router = Router();

// Platform back-office access is enforced on the server: the caller must be a
// Ledgerly platform staff account, regardless of their tenant role.
async function requirePlatformStaff(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.auth) return next(unauthorized());
    const user = await prisma.user.findUnique({ where: { id: req.auth.userId } });
    if (!user?.isPlatformStaff && user?.role !== 'accountant') return next(forbidden());
    next();
  } catch (err) {
    next(err);
  }
}

router.use(requireAuth, requirePlatformStaff);

router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [orgs, users, invoices, expenses] = await Promise.all([
      prisma.organization.count(),
      prisma.user.count(),
      prisma.invoice.count(),
      prisma.expense.count(),
    ]);
    res.json({ orgs, users, invoices, expenses });
  })
);

router.get(
  '/orgs',
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const orgs = await prisma.organization.findMany({
      where: search ? { name: { contains: search, mode: 'insensitive' } } : {},
      select: {
        id: true,
        name: true,
        slug: true,
        plan: true,
        createdAt: true,
        _count: { select: { users: true, invoices: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ items: orgs });
  })
);

router.get(
  '/orgs/:id',
  asyncHandler(async (req, res) => {
    const org = await prisma.organization.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        name: true,
        slug: true,
        plan: true,
        creditBalance: true,
        createdAt: true,
        _count: { select: { users: true, invoices: true, expenses: true } },
      },
    });
    if (!org) throw notFound('Organization not found');
    res.json(org);
  })
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const users = await prisma.user.findMany({
      where: search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {},
      select: { id: true, email: true, name: true, role: true, orgId: true, isPlatformStaff: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ items: users });
  })
);

export default router;
