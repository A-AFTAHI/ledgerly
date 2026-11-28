import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler, notFound, forbidden, badRequest } from '../lib/errors';
import { parse } from '../lib/validation';
import { requireAuth } from '../middleware/auth';
import { requireMinRole } from '../middleware/rbac';
import { atLeast } from '../lib/roles';

const router = Router();
router.use(requireAuth);

const EXPENSE_STATUSES = ['pending', 'approved', 'rejected'] as const;

const expenseSchema = z.object({
  amount: z.number().positive().max(1_000_000),
  currency: z.string().length(3).optional(),
  category: z.string().min(1).max(60),
  description: z.string().max(500).optional(),
  receiptPath: z.string().max(300).optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { orgId, userId, role } = req.auth!;
    const statusParam = typeof req.query.status === 'string' ? req.query.status : '';
    const status = (EXPENSE_STATUSES as readonly string[]).includes(statusParam) ? statusParam : undefined;
    const take = Math.min(Number(req.query.limit) || 25, 100);
    const skip = Number(req.query.offset) || 0;

    // Employees see only their own submissions; accountant and above see the org.
    const where = {
      orgId,
      ...(atLeast(role, 'accountant') ? {} : { submittedById: userId }),
      ...(status ? { status: status as (typeof EXPENSE_STATUSES)[number] } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.expense.findMany({
        where,
        include: { submittedBy: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        take,
        skip,
      }),
      prisma.expense.count({ where }),
    ]);
    res.json({ items, total });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = parse(expenseSchema, req.body);
    const expense = await prisma.expense.create({
      data: {
        orgId: req.auth!.orgId,
        submittedById: req.auth!.userId,
        amount: data.amount.toFixed(2),
        currency: data.currency || 'USD',
        category: data.category,
        description: data.description,
        receiptPath: data.receiptPath,
        status: 'pending',
      },
    });
    res.status(201).json(expense);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { orgId, userId, role } = req.auth!;
    const expense = await prisma.expense.findFirst({
      where: { id: req.params.id, orgId },
      include: {
        submittedBy: { select: { id: true, name: true } },
        approvedBy: { select: { id: true, name: true } },
      },
    });
    if (!expense) throw notFound('Expense not found');
    if (!atLeast(role, 'accountant') && expense.submittedById !== userId) {
      throw notFound('Expense not found');
    }
    res.json(expense);
  })
);

async function decide(req: import('express').Request, status: 'approved' | 'rejected') {
  const { orgId, userId } = req.auth!;
  const expense = await prisma.expense.findFirst({ where: { id: req.params.id, orgId } });
  if (!expense) throw notFound('Expense not found');
  if (expense.status !== 'pending') throw badRequest('Expense has already been decided');
  // An approver cannot decide on their own submission.
  if (expense.submittedById === userId) throw forbidden('You cannot decide on your own expense');
  return prisma.expense.update({
    where: { id: expense.id },
    data: {
      status,
      approvedById: userId,
      approvedAt: status === 'approved' ? new Date() : null,
    },
  });
}

router.post(
  '/:id/approve',
  requireMinRole('accountant'),
  asyncHandler(async (req, res) => {
    res.json(await decide(req, 'approved'));
  })
);

router.post(
  '/:id/reject',
  requireMinRole('accountant'),
  asyncHandler(async (req, res) => {
    res.json(await decide(req, 'rejected'));
  })
);

export default router;
