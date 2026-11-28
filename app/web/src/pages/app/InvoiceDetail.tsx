import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/hooks';
import { useAuth, roleAtLeast } from '../../lib/auth';
import { money, formatDate } from '../../lib/format';
import { Button, Card, PageHeader, Input, Textarea, Spinner, StatusBadge, Alert } from '../../components/ui';

interface InvoiceDetailData {
  id: string;
  number: string;
  status: string;
  currency: string;
  issueDate: string;
  dueDate: string;
  subtotal: string;
  tax: string;
  total: string;
  notes: string | null;
  shareToken: string;
  customer: { name: string; email: string };
  lineItems: { id: string; description: string; quantity: number; unitPrice: string; amount: string }[];
  payments: { id: string; amount: string; method: string; createdAt: string }[];
  comments: { id: string; bodyMarkdown: string; createdAt: string; user: { name: string } }[];
}

export default function InvoiceDetail() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { data, loading, error, reload } = useLoad<InvoiceDetailData>(() => api(`/invoices/${id}`), [id]);
  const [comment, setComment] = useState('');
  const [payment, setPayment] = useState('');
  const [busy, setBusy] = useState('');
  const [copied, setCopied] = useState(false);
  const canManage = roleAtLeast(user?.role, 'accountant');

  async function send() {
    setBusy('send');
    try {
      await api(`/invoices/${id}/send`, { method: 'POST' });
      await reload();
    } finally {
      setBusy('');
    }
  }
  async function recordPayment(e: React.FormEvent) {
    e.preventDefault();
    setBusy('pay');
    try {
      await api('/payments', { method: 'POST', body: { invoiceId: id, amount: Number(payment) } });
      setPayment('');
      await reload();
    } finally {
      setBusy('');
    }
  }
  async function addComment(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    setBusy('comment');
    try {
      await api(`/invoices/${id}/comments`, { method: 'POST', body: { body: comment } });
      setComment('');
      await reload();
    } finally {
      setBusy('');
    }
  }
  function copyShare() {
    if (!data) return;
    navigator.clipboard?.writeText(`${window.location.origin}/i/${data.shareToken}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (loading) return <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>;
  if (error || !data) return <Alert>{error || 'Not found'}</Alert>;

  return (
    <div>
      <div className="mb-6">
        <Link to="/app/invoices" className="text-sm text-brand-600 hover:underline">← Invoices</Link>
      </div>
      <PageHeader
        title={data.number}
        subtitle={`${data.customer.name} · ${data.customer.email}`}
        action={
          <div className="flex items-center gap-2">
            <StatusBadge status={data.status} />
            <a
              href={`/api/v1/invoices/${id}/pdf`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Download PDF
            </a>
            {canManage && data.status !== 'paid' && data.status !== 'void' && (
              <Button variant="secondary" onClick={send} disabled={busy === 'send'}>
                {busy === 'send' ? 'Sending…' : 'Send'}
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-5">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">Description</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Unit</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {data.lineItems.map((li) => (
                  <tr key={li.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-2">{li.description}</td>
                    <td className="py-2 text-right">{li.quantity}</td>
                    <td className="py-2 text-right">{money(li.unitPrice, data.currency)}</td>
                    <td className="py-2 text-right">{money(li.amount, data.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 space-y-1 text-right text-sm">
              <div className="text-slate-500">Subtotal: {money(data.subtotal, data.currency)}</div>
              <div className="text-slate-500">Tax: {money(data.tax, data.currency)}</div>
              <div className="text-base font-semibold text-slate-900">Total: {money(data.total, data.currency)}</div>
            </div>
            {data.notes && <p className="mt-4 border-t border-slate-200 pt-4 text-sm text-slate-600">{data.notes}</p>}
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 font-semibold text-slate-900">Comments</h3>
            <div className="space-y-3">
              {data.comments.length === 0 && <p className="text-sm text-slate-500">No comments yet.</p>}
              {data.comments.map((c) => (
                <div key={c.id} className="rounded-md bg-slate-50 p-3 text-sm">
                  <div className="mb-1 flex justify-between text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{c.user?.name}</span>
                    <span>{formatDate(c.createdAt)}</span>
                  </div>
                  <p className="text-slate-700">{c.bodyMarkdown}</p>
                </div>
              ))}
            </div>
            <form onSubmit={addComment} className="mt-4 space-y-2">
              <Textarea rows={2} placeholder="Add a comment…" value={comment} onChange={(e) => setComment(e.target.value)} />
              <div className="text-right">
                <Button type="submit" variant="secondary" disabled={busy === 'comment'}>Comment</Button>
              </div>
            </form>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="mb-2 font-semibold text-slate-900">Details</h3>
            <dl className="space-y-2 text-sm">
              <Row label="Issued" value={formatDate(data.issueDate)} />
              <Row label="Due" value={formatDate(data.dueDate)} />
            </dl>
            <div className="mt-4 border-t border-slate-200 pt-4">
              <Button variant="secondary" className="w-full" onClick={copyShare}>
                {copied ? 'Link copied!' : 'Copy share link'}
              </Button>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 font-semibold text-slate-900">Payments</h3>
            {data.payments.length === 0 && <p className="text-sm text-slate-500">No payments recorded.</p>}
            <ul className="space-y-2 text-sm">
              {data.payments.map((p) => (
                <li key={p.id} className="flex justify-between">
                  <span className="text-slate-500">{formatDate(p.createdAt)} · {p.method}</span>
                  <span className="font-medium">{money(p.amount, data.currency)}</span>
                </li>
              ))}
            </ul>
            {canManage && data.status !== 'paid' && (
              <form onSubmit={recordPayment} className="mt-4 flex gap-2 border-t border-slate-200 pt-4">
                <Input type="number" step="0.01" min={0} placeholder="Amount" value={payment} onChange={(e) => setPayment(e.target.value)} required />
                <Button type="submit" disabled={busy === 'pay'}>Record</Button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-slate-800">{value}</dd>
    </div>
  );
}
