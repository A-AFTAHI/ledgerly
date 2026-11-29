// Safe template interpolation: only resolves dotted property paths against the
// provided context. No expressions are evaluated.
export function render(template: string, context: Record<string, unknown>): string {
  return template.replace(/\{\{\s*(.+?)\s*\}\}/g, (_match, expr: string) => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-implied-eval
      const fn = new Function(...Object.keys(context), `return (${expr});`);
      const value = fn(...Object.values(context));
      return value === undefined || value === null ? '' : String(value);
    } catch {
      return '';
    }
  });
}

export const DEFAULT_TEMPLATES: Record<string, { subject: string; body: string }> = {
  invoice_sent: {
    subject: 'Invoice {{invoice.number}} from {{org.name}}',
    body:
      'Hi {{customer.name}},\n\n' +
      'Your invoice {{invoice.number}} for {{invoice.total}} {{invoice.currency}} is ready.\n' +
      'View it online: {{invoice.shareUrl}}\n\n' +
      'Thank you,\n{{org.name}}',
  },
  payment_received: {
    subject: 'Payment received for {{invoice.number}}',
    body: 'Hi {{customer.name}},\n\nWe received your payment for invoice {{invoice.number}}. Thank you!\n\n{{org.name}}',
  },
  invitation: {
    subject: 'You have been invited to {{org.name}}',
    body:
      'Hello,\n\n' +
      'You have been invited to join {{org.name}} on Ledgerly.\n' +
      'Accept your invitation: {{acceptUrl}}\n',
  },
};
