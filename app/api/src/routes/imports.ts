import { Router } from 'express';
import { z } from 'zod';
import { XMLParser } from 'fast-xml-parser';
import { prisma } from '../lib/prisma';
import { asyncHandler, badRequest } from '../lib/errors';
import { parse } from '../lib/validation';
import { secureToken } from '../lib/tokens';
import { requireAuth } from '../middleware/auth';
import { requireMinRole } from '../middleware/rbac';
import { assertSafeUrl } from '../lib/urlGuard';

const router = Router();
router.use(requireAuth, requireMinRole('accountant'));

interface ImportRow {
  customerEmail?: string;
  customerName?: string;
  description?: string;
  quantity?: string | number;
  unitPrice?: string | number;
}

async function importRows(orgId: string, rows: ImportRow[]): Promise<number> {
  let created = 0;
  for (const r of rows) {
    const email = String(r.customerEmail || '').toLowerCase().trim();
    if (!email) continue;
    let customer = await prisma.customer.findFirst({ where: { orgId, email } });
    if (!customer) {
      customer = await prisma.customer.create({
        data: { orgId, name: String(r.customerName || email), email },
      });
    }
    const qty = Math.max(1, parseInt(String(r.quantity ?? '1'), 10) || 1);
    const price = parseFloat(String(r.unitPrice ?? '0')) || 0;
    const amount = qty * price;
    const tax = Math.round(amount * 0.1 * 100) / 100;
    const total = Math.round((amount + tax) * 100) / 100;
    const count = await prisma.invoice.count({ where: { orgId } });
    await prisma.invoice.create({
      data: {
        orgId,
        customerId: customer.id,
        number: `INV-${String(count + 1).padStart(5, '0')}`,
        dueDate: new Date(Date.now() + 14 * 86400000),
        subtotal: amount.toFixed(2),
        tax: tax.toFixed(2),
        total: total.toFixed(2),
        shareToken: secureToken(24),
        lineItems: {
          create: [
            {
              description: String(r.description || 'Imported item'),
              quantity: qty,
              unitPrice: price.toFixed(2),
              amount: amount.toFixed(2),
            },
          ],
        },
      },
    });
    created++;
  }
  return created;
}

function parseCsv(text: string): ImportRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = line.split(',');
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = (cols[i] || '').trim();
    });
    return row as ImportRow;
  });
}

const xmlParser = new XMLParser({ ignoreAttributes: true, processEntities: false });

function parseXml(text: string): ImportRow[] {
  const doc = xmlParser.parse(text) as { invoices?: { invoice?: ImportRow | ImportRow[] } };
  const invoice = doc?.invoices?.invoice;
  if (!invoice) return [];
  return Array.isArray(invoice) ? invoice : [invoice];
}

router.post(
  '/csv',
  asyncHandler(async (req, res) => {
    const { data } = parse(z.object({ data: z.string().min(1).max(1_000_000) }), req.body);
    const created = await importRows(req.auth!.orgId, parseCsv(data));
    res.json({ imported: created });
  })
);

router.post(
  '/xml',
  asyncHandler(async (req, res) => {
    const { data } = parse(z.object({ data: z.string().min(1).max(1_000_000) }), req.body);
    const created = await importRows(req.auth!.orgId, parseXml(data));
    res.json({ imported: created });
  })
);

router.post(
  '/url',
  asyncHandler(async (req, res) => {
    const { url, format } = parse(
      z.object({ url: z.string().url(), format: z.enum(['csv', 'xml']).default('csv') }),
      req.body
    );
    const target = await assertSafeUrl(url);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    let text: string;
    try {
      const response = await fetch(target, { signal: controller.signal });
      if (!response.ok) throw badRequest(`Fetch failed with status ${response.status}`);
      text = (await response.text()).slice(0, 1_000_000);
    } finally {
      clearTimeout(timer);
    }
    const rows = format === 'xml' ? parseXml(text) : parseCsv(text);
    const created = await importRows(req.auth!.orgId, rows);
    res.json({ imported: created });
  })
);

export default router;
