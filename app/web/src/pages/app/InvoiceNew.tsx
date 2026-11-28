import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/hooks';
import { money } from '../../lib/format';
import { Button, Card, PageHeader, Input, Select, Field, Alert } from '../../components/ui';

interface Customer {
  id: string;
  name: string;
}
interface LineItem {
  description: string;
  quantity: number;
  unitPrice: number;
}

export default function InvoiceNew() {
  const navigate = useNavigate();
  const { data: customers } = useLoad<{ items: Customer[] }>(() => api('/customers?limit=200'), []);
  const [customerId, setCustomerId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<LineItem[]>([{ description: '', quantity: 1, unitPrice: 0 }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const tax = Math.round(subtotal * 0.1 * 100) / 100;

  function setItem(idx: number, patch: Partial<LineItem>) {
    setItems((arr) => arr.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const body = {
        customerId,
        notes: notes || undefined,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
        lineItems: items.map((i) => ({
          description: i.description,
          quantity: Number(i.quantity),
          unitPrice: Number(i.unitPrice),
        })),
      };
      const inv = await api<{ id: string }>('/invoices', { method: 'POST', body });
      navigate(`/app/invoices/${inv.id}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="New invoice" />
      <form onSubmit={onSubmit} className="space-y-5">
        {error && <Alert>{error}</Alert>}
        <Card className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Customer">
              <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
                <option value="">Select a customer…</option>
                {customers?.items.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Due date">
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Field>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-3 text-sm font-medium text-slate-700">Line items</div>
          <div className="space-y-3">
            {items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <Input
                  className="col-span-6"
                  placeholder="Description"
                  value={it.description}
                  onChange={(e) => setItem(idx, { description: e.target.value })}
                  required
                />
                <Input
                  className="col-span-2"
                  type="number"
                  min={1}
                  value={it.quantity}
                  onChange={(e) => setItem(idx, { quantity: Number(e.target.value) })}
                />
                <Input
                  className="col-span-3"
                  type="number"
                  min={0}
                  step="0.01"
                  value={it.unitPrice}
                  onChange={(e) => setItem(idx, { unitPrice: Number(e.target.value) })}
                />
                <button
                  type="button"
                  className="col-span-1 text-slate-400 hover:text-red-600"
                  onClick={() => setItems((a) => (a.length > 1 ? a.filter((_, i) => i !== idx) : a))}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="mt-3 text-sm text-brand-600 hover:underline"
            onClick={() => setItems((a) => [...a, { description: '', quantity: 1, unitPrice: 0 }])}
          >
            + Add line item
          </button>
          <div className="mt-4 space-y-1 border-t border-slate-200 pt-4 text-right text-sm">
            <div className="text-slate-500">Subtotal: {money(subtotal)}</div>
            <div className="text-slate-500">Tax (10%): {money(tax)}</div>
            <div className="text-base font-semibold text-slate-900">Total: {money(subtotal + tax)}</div>
          </div>
        </Card>

        <Card className="p-5">
          <Field label="Notes">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional note for the customer" />
          </Field>
        </Card>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={() => navigate('/app/invoices')}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !customerId}>
            {busy ? 'Creating…' : 'Create invoice'}
          </Button>
        </div>
      </form>
    </div>
  );
}
