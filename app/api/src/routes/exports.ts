import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../lib/errors';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

// A cell that begins with a character a spreadsheet would treat as a formula is
// prefixed with a single quote so it renders as text.
function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

router.get(
  '/invoices.csv',
  asyncHandler(async (req, res) => {
    const invoices = await prisma.invoice.findMany({
      where: { orgId: req.auth!.orgId },
      include: { customer: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 10000,
    });
    const header = ['Number', 'Customer', 'Status', 'Currency', 'Total', 'Issue Date', 'Due Date'];
    const rows = invoices.map((inv) =>
      [
        inv.number,
        inv.customer.name,
        inv.status,
        inv.currency,
        inv.total.toString(),
        inv.issueDate.toISOString().slice(0, 10),
        inv.dueDate.toISOString().slice(0, 10),
      ]
        .map(csvCell)
        .join(',')
    );
    const csv = [header.map(csvCell).join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="invoices.csv"');
    res.send(csv);
  })
);

export default router;
