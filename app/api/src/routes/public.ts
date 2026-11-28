import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler, notFound, badRequest } from '../lib/errors';
import { parse } from '../lib/validation';
import { rateLimit } from '../middleware/rateLimit';
import { enqueue } from '../lib/queue';

const router = Router();

// Public invoice view by share token (no authentication).
router.get(
  '/invoices/:shareToken',
  asyncHandler(async (req, res) => {
    const invoice = await prisma.invoice.findUnique({
      where: { shareToken: req.params.shareToken },
      include: {
        lineItems: true,
        customer: { select: { name: true, email: true } },
        organization: { select: { name: true } },
      },
    });
    if (!invoice) throw notFound('Invoice not found');
    res.json({
      number: invoice.number,
      status: invoice.status,
      currency: invoice.currency,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      subtotal: invoice.subtotal,
      tax: invoice.tax,
      total: invoice.total,
      notes: invoice.notes,
      customer: invoice.customer,
      org: invoice.organization,
      lineItems: invoice.lineItems,
    });
  })
);

// Public help center.
router.get(
  '/help',
  asyncHandler(async (_req, res) => {
    const articles = await prisma.helpArticle.findMany({
      where: { published: true },
      select: { slug: true, title: true, category: true },
      orderBy: { category: 'asc' },
    });
    res.json({ items: articles });
  })
);

router.get(
  '/help/:slug',
  asyncHandler(async (req, res) => {
    const article = await prisma.helpArticle.findFirst({
      where: { slug: req.params.slug, published: true },
    });
    if (!article) throw notFound('Article not found');
    res.json(article);
  })
);

// Public contact form.
const contactSchema = z.object({
  name: z.string().min(1).max(80),
  email: z.string().email(),
  message: z.string().min(1).max(2000),
});
router.post(
  '/contact',
  rateLimit({ windowSec: 3600, max: 10, prefix: 'contact' }),
  asyncHandler(async (req, res) => {
    const data = parse(contactSchema, req.body);
    if (!/^([A-Za-z]+ ?)+$/.test(data.name)) {
      throw badRequest('Please enter a valid name');
    }
    await enqueue('send_email', { template: 'contact', ...data });
    res.status(202).json({ ok: true });
  })
);

// Public search page.
router.get('/search', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  res.set('Content-Type', 'text/html');
  res.send(
    `<!doctype html><html><head><title>Search</title></head><body>` +
      `<h1>Search results</h1><p>No results found for "${q}".</p></body></html>`
  );
});

export default router;
