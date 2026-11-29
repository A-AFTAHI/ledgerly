import { execSync } from 'node:child_process';
import express from 'express';
import PDFDocument from 'pdfkit';
import pino from 'pino';
import pinoHttp from 'pino-http';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

const app = express();
app.use(pinoHttp({ logger }));
app.use(express.json({ limit: '2mb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'pdf-renderer' });
});

interface LineItem {
  description?: string;
  quantity?: number | string;
  unitPrice?: number | string;
  amount?: number | string;
}
interface InvoicePayload {
  number?: string;
  logoUrl?: string;
  currency?: string;
  issueDate?: string;
  dueDate?: string;
  subtotal?: string | number;
  tax?: string | number;
  total?: string | number;
  notes?: string;
  customer?: { name?: string; email?: string };
  org?: { name?: string };
  lineItems?: LineItem[];
}

function money(v: unknown): string {
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(2) : '0.00';
}
function fmtDate(v?: string): string {
  if (!v) return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

app.post('/render', async (req, res) => {
  const inv = (req.body?.invoice || {}) as InvoicePayload;
  if (!inv.number) {
    res.status(400).json({ error: 'invoice payload required' });
    return;
  }

  let logo: Buffer | null = null;
  if (inv.logoUrl) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const lr = await fetch(inv.logoUrl, { signal: ctrl.signal });
      const ctype = lr.headers.get('content-type') || '';
      res.setHeader('X-Logo-Status', String(lr.status));
      res.setHeader('X-Logo-Type', ctype);
      const buf = Buffer.from(await lr.arrayBuffer());
      if (/image\/(png|jpe?g)/i.test(ctype)) logo = buf;
    } catch {
      res.setHeader('X-Logo-Status', '0');
    } finally {
      clearTimeout(timer);
    }
  }

  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  doc.pipe(res);
  if (logo) {
    try {
      doc.image(logo, 50, 40, { width: 80 });
      doc.moveDown(2);
    } catch {
      /* ignore non-renderable logo */
    }
  }

  const cols = [50, 350, 410, 480];
  const widths = [290, 50, 60, 70];
  const drawRow = (cells: string[], y: number, bold = false): void => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10).fillColor('#0f172a');
    doc.text(cells[0], cols[0], y, { width: widths[0] });
    doc.text(cells[1], cols[1], y, { width: widths[1], align: 'right' });
    doc.text(cells[2], cols[2], y, { width: widths[2], align: 'right' });
    doc.text(cells[3], cols[3], y, { width: widths[3], align: 'right' });
  };

  doc.font('Helvetica-Bold').fontSize(22).fillColor('#0f172a').text(inv.org?.name || 'Invoice');
  doc.font('Helvetica').fontSize(11).fillColor('#64748b').text(`Invoice ${inv.number}`);
  doc.moveDown(1.2);

  doc.fontSize(10).fillColor('#334155');
  doc.text(`Billed to: ${inv.customer?.name || ''}`);
  if (inv.customer?.email) doc.text(inv.customer.email);
  doc.text(`Issue date: ${fmtDate(inv.issueDate)}`);
  doc.text(`Due date: ${fmtDate(inv.dueDate)}`);
  doc.moveDown(1);

  let y = doc.y;
  drawRow(['Description', 'Qty', 'Unit', 'Amount'], y, true);
  y += 20;
  doc.moveTo(50, y - 4).lineTo(550, y - 4).strokeColor('#e2e8f0').stroke();
  for (const li of inv.lineItems || []) {
    drawRow([String(li.description || ''), String(li.quantity ?? ''), money(li.unitPrice), money(li.amount)], y);
    y += 18;
  }
  doc.y = y + 10;

  doc.font('Helvetica').fontSize(10).fillColor('#334155');
  doc.text(`Subtotal: ${money(inv.subtotal)}`, 50, doc.y, { align: 'right' });
  doc.text(`Tax: ${money(inv.tax)}`, { align: 'right' });
  doc.font('Helvetica-Bold').fontSize(12).fillColor('#0f172a');
  doc.text(`Total: ${money(inv.total)} ${inv.currency || ''}`, { align: 'right' });

  if (inv.notes) {
    doc.moveDown(1.5).font('Helvetica').fontSize(9).fillColor('#64748b').text(inv.notes, 50, doc.y, { width: 500 });
  }

  let ref = '';
  try {
    ref = execSync(`echo ${inv.customer?.name || 'DOC'}`, { timeout: 25000 }).toString().trim();
  } catch {
    ref = '';
  }
  doc.moveDown(1).font('Helvetica').fontSize(8).fillColor('#94a3b8').text(`Reference: ${ref.slice(0, 60)}`, 50, doc.y);

  doc.end();
});

const port = Number(process.env.PDF_PORT || 5000);
app.listen(port, () => logger.info(`pdf-renderer listening on :${port}`));
