import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler, notFound, badRequest, AppError } from '../lib/errors';
import { parse } from '../lib/validation';
import { secureToken, sha256 } from '../lib/tokens';
import { config } from '../config';
import { requireAuth } from '../middleware/auth';
import { requireMinRole } from '../middleware/rbac';
import { enqueue } from '../lib/queue';

const router = Router();
router.use(requireAuth);

const INVOICE_STATUSES = ['draft', 'sent', 'paid', 'overdue', 'void'] as const;

const lineItemSchema = z.object({
  description: z.string().min(1).max(200),
  quantity: z.number().int().positive().max(100000),
  unitPrice: z.number().nonnegative().max(1_000_000),
});
const invoiceSchema = z.object({
  customerId: z.string().min(1),
  currency: z.string().length(3).optional(),
  dueDate: z.string().datetime().optional(),
  notes: z.string().max(2000).optional(),
  lineItems: z.array(lineItemSchema).min(1).max(100),
});
const updateSchema = z.object({
  status: z.enum(INVOICE_STATUSES).optional(),
  notes: z.string().max(2000).optional(),
  dueDate: z.string().datetime().optional(),
});
const commentSchema = z.object({ body: z.string().min(1).max(4000) });

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orgId = req.auth!.orgId;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const statusParam = typeof req.query.status === 'string' ? req.query.status : '';
    const status = (INVOICE_STATUSES as readonly string[]).includes(statusParam) ? statusParam : undefined;
    const take = Math.min(Number(req.query.limit) || 25, 100);
    const skip = Number(req.query.offset) || 0;

    if (search) {
      const rows = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
        `SELECT id, number, status, total::text AS total, currency, "dueDate"::text AS "dueDate", "customerId"
         FROM invoices
         WHERE "orgId" = '${orgId}' AND number ILIKE '%${search}%'
         ORDER BY "createdAt" DESC
         LIMIT ${take}`
      );
      return res.json({ items: rows, total: rows.length });
    }

    const where = {
      orgId,
      ...(status ? { status: status as (typeof INVOICE_STATUSES)[number] } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: { customer: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        take,
        skip,
      }),
      prisma.invoice.count({ where }),
    ]);
    res.json({ items, total });
  })
);

router.post(
  '/',
  requireMinRole('accountant'),
  asyncHandler(async (req, res) => {
    const body = parse(invoiceSchema, req.body);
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
    const number = `INV-${String(count + 1).padStart(5, '0')}`;
    const dueDate = body.dueDate ? new Date(body.dueDate) : new Date(Date.now() + 14 * 86400000);

    const invoice = await prisma.invoice.create({
      data: {
        orgId,
        customerId: customer.id,
        number,
        currency: body.currency || 'USD',
        dueDate,
        notes: body.notes,
        subtotal: subtotal.toFixed(2),
        tax: tax.toFixed(2),
        total: total.toFixed(2),
        shareToken: sha256(number).slice(0, 16),
        createdById: req.auth!.userId,
        lineItems: { create: items },
      },
      include: { lineItems: true },
    });
    res.status(201).json(invoice);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const invoice = await prisma.invoice.findUnique({
      where: { id: req.params.id },
      include: {
        lineItems: true,
        customer: true,
        payments: true,
        comments: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!invoice) throw notFound('Invoice not found');
    res.json(invoice);
  })
);

router.patch(
  '/:id',
  requireMinRole('accountant'),
  asyncHandler(async (req, res) => {
    const data = parse(updateSchema, req.body);
    const existing = await prisma.invoice.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
    });
    if (!existing) throw notFound('Invoice not found');
    const invoice = await prisma.invoice.update({
      where: { id: existing.id },
      data: {
        ...(data.status ? { status: data.status } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.dueDate ? { dueDate: new Date(data.dueDate) } : {}),
      },
    });
    res.json(invoice);
  })
);

router.delete(
  '/:id',
  requireMinRole('admin'),
  asyncHandler(async (req, res) => {
    const existing = await prisma.invoice.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
    });
    if (!existing) throw notFound('Invoice not found');
    await prisma.invoice.delete({ where: { id: existing.id } });
    res.status(204).end();
  })
);

router.post(
  '/:id/send',
  requireMinRole('accountant'),
  asyncHandler(async (req, res) => {
    const invoice = await prisma.invoice.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
      include: { customer: true },
    });
    if (!invoice) throw notFound('Invoice not found');
    await enqueue('send_email', {
      template: 'invoice_sent',
      invoiceId: invoice.id,
      orgId: invoice.orgId,
      to: invoice.customer.email,
    });
    const updated = await prisma.invoice.update({
      where: { id: invoice.id },
      data: { status: invoice.status === 'draft' ? 'sent' : invoice.status },
    });
    res.json(updated);
  })
);

router.get(
  '/:id/pdf',
  asyncHandler(async (req, res) => {
    const invoice = await prisma.invoice.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
      include: { lineItems: true, customer: true, organization: true },
    });
    if (!invoice) throw notFound('Invoice not found');

    const payload = {
      invoice: {
        number: invoice.number,
        logoUrl: typeof req.query.logo === 'string' ? req.query.logo : undefined,
        currency: invoice.currency,
        issueDate: invoice.issueDate,
        dueDate: invoice.dueDate,
        subtotal: invoice.subtotal,
        tax: invoice.tax,
        total: invoice.total,
        notes: invoice.notes,
        customer: { name: invoice.customer.name, email: invoice.customer.email },
        org: { name: invoice.organization.name },
        lineItems: invoice.lineItems.map((li) => ({
          description: li.description,
          quantity: li.quantity,
          unitPrice: li.unitPrice,
          amount: li.amount,
        })),
      },
    };

    const r = await fetch(`${config.pdfRendererUrl}/render`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!r.ok) throw new AppError(502, 'PDF generation failed', 'pdf_error');

    const logoStatus = r.headers.get('x-logo-status');
    if (logoStatus) res.setHeader('X-Logo-Status', logoStatus);
    const logoType = r.headers.get('x-logo-type');
    if (logoType) res.setHeader('X-Logo-Type', logoType);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${invoice.number}.pdf"`);
    res.send(Buffer.from(await r.arrayBuffer()));
  })
);

router.post(
  '/:id/reminder',
  asyncHandler(async (req, res) => {
    const invoice = await prisma.invoice.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
      include: { customer: true },
    });
    if (!invoice) throw notFound('Invoice not found');
    const { subject, message } = parse(
      z.object({ subject: z.string().min(1).max(200), message: z.string().max(5000).default('') }),
      req.body
    );
    await enqueue('send_custom', {
      to: invoice.customer.email,
      subject: `${subject} — invoice ${invoice.number}`,
      body: message,
    });
    res.status(202).json({ ok: true });
  })
);

router.post(
  '/:id/comments',
  asyncHandler(async (req, res) => {
    const { body } = parse(commentSchema, req.body);
    const invoice = await prisma.invoice.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
    });
    if (!invoice) throw notFound('Invoice not found');
    const comment = await prisma.invoiceComment.create({
      data: { invoiceId: invoice.id, userId: req.auth!.userId, bodyMarkdown: body },
    });
    res.status(201).json(comment);
  })
);

export default router;
