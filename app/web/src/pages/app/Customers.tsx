import { useState } from 'react';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/hooks';
import { useAuth, roleAtLeast } from '../../lib/auth';
import { Button, Card, PageHeader, Input, Field, Spinner, EmptyState, Alert } from '../../components/ui';

interface Customer {
  id: string;
  name: string;
  email: string;
  city: string | null;
  country: string | null;
}

export default function Customers() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', city: '', country: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const { data, loading, error: loadError, reload } = useLoad<{ items: Customer[]; total: number }>(
    () => api(`/customers?limit=100${query ? `&search=${encodeURIComponent(query)}` : ''}`),
    [query]
  );
  const canManage = roleAtLeast(user?.role, 'accountant');

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/customers', {
        method: 'POST',
        body: {
          name: form.name,
          email: form.email,
          phone: form.phone || undefined,
          city: form.city || undefined,
          country: form.country || undefined,
        },
      });
      setForm({ name: '', email: '', phone: '', city: '', country: '' });
      setOpen(false);
      await reload();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle={data ? `${data.total} total` : undefined}
        action={canManage && <Button onClick={() => setOpen((v) => !v)}>{open ? 'Close' : 'New customer'}</Button>}
      />

      {open && (
        <Card className="mb-4 p-5">
          <form onSubmit={create} className="space-y-4">
            {error && <Alert>{error}</Alert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
              <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></Field>
              <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
              <Field label="City"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
            </div>
            <div className="text-right">
              <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save customer'}</Button>
            </div>
          </form>
        </Card>
      )}

      <form onSubmit={(e) => { e.preventDefault(); setQuery(search); }} className="mb-4 flex gap-3">
        <Input placeholder="Search customers…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Button type="submit" variant="secondary">Search</Button>
      </form>

      {loadError && <Alert>{loadError}</Alert>}
      {loading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : data && data.items.length === 0 ? (
        <EmptyState title="No customers yet" />
      ) : (
        <Card>
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Location</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((c) => (
                <tr key={c.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-medium text-slate-800">{c.name}</td>
                  <td className="px-4 py-3 text-slate-600">{c.email}</td>
                  <td className="px-4 py-3 text-slate-500">{[c.city, c.country].filter(Boolean).join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
