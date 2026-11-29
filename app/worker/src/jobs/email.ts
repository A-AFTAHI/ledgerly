import { prisma } from '../lib/prisma';
import { sendMail } from '../lib/mailer';
import { render, DEFAULT_TEMPLATES } from '../lib/templates';
import { logger } from '../lib/logger';

const APP_URL = process.env.APP_URL || 'http://localhost:8080';
const SUPPORT = process.env.MAIL_FROM || 'no-reply@ledgerly.local';

type JobData = Record<string, string | undefined>;

async function getTemplate(orgId: string, key: string): Promise<{ subject: string; body: string }> {
  const t = await prisma.emailTemplate
    .findUnique({ where: { orgId_key: { orgId, key } } })
    .catch(() => null);
  return t ?? DEFAULT_TEMPLATES[key];
}

async function invoiceSent(data: JobData): Promise<void> {
  const invoice = await prisma.invoice.findUnique({
    where: { id: data.invoiceId },
    include: { customer: true, organization: true },
  });
  if (!invoice) {
    logger.warn({ id: data.invoiceId }, 'invoice not found for email');
    return;
  }
  const tpl = await getTemplate(invoice.orgId, 'invoice_sent');
  const ctx = {
    invoice: {
      number: invoice.number,
      total: String(invoice.total),
      currency: invoice.currency,
      shareUrl: `${APP_URL}/i/${invoice.shareToken}`,
    },
    customer: { name: invoice.customer.name },
    org: { name: invoice.organization.name },
  };
  await sendMail({
    to: data.to || invoice.customer.email,
    subject: render(tpl.subject, ctx),
    text: render(tpl.body, ctx),
    html: `<div><p>Hi ${invoice.customer.name},</p><p>Your invoice ${invoice.number} for ${invoice.total} ${invoice.currency} is ready.</p></div>`,
  });
  logger.info({ invoice: invoice.number }, 'sent invoice email');
}

async function invitation(data: JobData): Promise<void> {
  const org = data.orgId ? await prisma.organization.findUnique({ where: { id: data.orgId } }) : null;
  const tpl = await getTemplate(data.orgId || '', 'invitation');
  const ctx = {
    org: { name: org?.name || 'your team' },
    acceptUrl: `${APP_URL}/invite/${data.token}`,
  };
  await sendMail({ to: data.to || '', subject: render(tpl.subject, ctx), text: render(tpl.body, ctx) });
  logger.info({ to: data.to }, 'sent invitation email');
}

async function passwordReset(data: JobData): Promise<void> {
  const base = data.host ? `http://${data.host}` : APP_URL;
  const url = `${base}/reset-password?token=${data.token}`;
  await sendMail({
    to: data.email || '',
    subject: 'Reset your Ledgerly password',
    text: `We received a request to reset your password.\n\nReset it here:\n${url}\n\nIf you did not request this, you can ignore this email.`,
  });
  logger.info({ to: data.email }, 'sent password reset email');
}

async function contact(data: JobData): Promise<void> {
  await sendMail({
    to: SUPPORT,
    subject: `Contact form: ${data.name}`,
    text: `From: ${data.name} <${data.email}>\n\n${data.message}`,
  });
  logger.info({ from: data.email }, 'sent contact email');
}

async function customNotification(data: JobData): Promise<void> {
  const to = data.to || '';
  const subject = data.subject || '';
  const raw =
    `From: ${SUPPORT}\r\n` +
    `To: ${to}\r\n` +
    `Subject: ${subject}\r\n` +
    'MIME-Version: 1.0\r\n' +
    'Content-Type: text/plain; charset=utf-8\r\n' +
    '\r\n' +
    (data.body || '');
  await sendMail({ to, subject, text: data.body || '', raw });
  logger.info({ to }, 'sent custom notification');
}

export async function handleEmailJob(name: string, data: JobData): Promise<void> {
  if (name === 'password_reset_email') return passwordReset(data);
  if (name === 'send_custom') return customNotification(data);
  if (name === 'send_email') {
    switch (data.template) {
      case 'invoice_sent':
        return invoiceSent(data);
      case 'invitation':
        return invitation(data);
      case 'contact':
        return contact(data);
      default:
        logger.warn({ template: data.template }, 'unknown email template');
        return;
    }
  }
  logger.warn({ name }, 'unhandled job');
}
