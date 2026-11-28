import { useState } from 'react';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/hooks';
import { useAuth, roleAtLeast } from '../../lib/auth';
import { money, formatDate } from '../../lib/format';
import { Button, Card, PageHeader, Input, Select, Field, Spinner, StatusBadge, EmptyState, Alert } from '../../components/ui';

interface Expense {
  id: string;
  amount: string;
  currency: string;
  category: string;
  description: string | null;
  status: string;
  createdAt: string;
  submittedBy: { id: string; name: string };
}

const CATEGORIES = ['Travel', 'Meals', 'Software', 'Office Supplies', 'Hardware', 'Marketing', 'Training', 'Utilities'];

export default function Expenses() {
  const { user } = useAuth();
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ amount: '', category: 'Travel', description: '' });
  const [busy, setBusy] = useState('');
  const canApprove = roleAtLeast(user?.role, 'accountant');

  const { data, loading, error, reload } = useLoad<{ items: Expense[]; total: number }>(
    () => api(`/expenses?limit=50${status ? `&status=${status}` : ''}`),
    [status]
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy('create');
    try {
      await api('/expenses', {
        method: 'POST',
        body: { amount: Number(form.amount), category: form.category, description: form.description || undefined },
      });
      setForm({ amount: '', category: 'Travel', description: '' });
      setOpen(false);
      await reload();
    } finally {
      setBusy('');
    }
  }

  async function decide(id: string, action: 'approve' | 'reject') {
    setBusy(id);
    try {
      await api(`/expenses/${id}/${action}`, { method: 'POST' });
      await reload();
    } finally {
      setBusy('');
    }
  }

  return (
    <div>
      <PageHeader
        title="Expenses"
        subtitle={data ? `${data.total} total` : undefined}
        action={<Button onClick={() => setOpen((v) => !v)}>{open ? 'Close' : 'Submit expense'}</Button>}
      />

      {open && (
        <Card className="mb-4 p-5">
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
            <Field label="Amount"><Input type="number" step="0.01" min={0} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required /></Field>
            <Field label="Category">
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Description"><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <div className="sm:col-span-3 text-right">
              <Button type="submit" disabled={busy === 'create'}>{busy === 'create' ? 'Submitting…' : 'Submit'}</Button>
            </div>
          </form>
        </Card>
      )}

      <div className="mb-4 flex gap-3">
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-48">
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </Select>
      </div>

      {error && <Alert>{error}</Alert>}
      {loading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : data && data.items.length === 0 ? (
        <EmptyState title="No expenses found" />
      ) : (
        <Card>
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Submitted by</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Amount</th>
                {canApprove && <th className="px-4 py-3"></th>}
              </tr>
            </thead>
            <tbody>
              {data?.items.map((ex) => (
                <tr key={ex.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{ex.category}</div>
                    {ex.description && <div className="text-xs text-slate-500">{ex.description}</div>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{ex.submittedBy?.name}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(ex.createdAt)}</td>
                  <td className="px-4 py-3"><StatusBadge status={ex.status} /></td>
                  <td className="px-4 py-3 text-right font-medium">{money(ex.amount, ex.currency)}</td>
                  {canApprove && (
                    <td className="px-4 py-3 text-right">
                      {ex.status === 'pending' && ex.submittedBy?.id !== user?.id && (
                        <div className="flex justify-end gap-2">
                          <Button variant="secondary" onClick={() => decide(ex.id, 'approve')} disabled={busy === ex.id}>Approve</Button>
                          <Button variant="danger" onClick={() => decide(ex.id, 'reject')} disabled={busy === ex.id}>Reject</Button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
