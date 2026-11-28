import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/hooks';
import { useAuth, roleAtLeast } from '../../lib/auth';
import { money, formatDate } from '../../lib/format';
import { Button, Card, PageHeader, Input, Select, Spinner, StatusBadge, EmptyState, Alert } from '../../components/ui';

interface InvoiceRow {
  id: string;
  number: string;
  status: string;
  total: string;
  currency: string;
  dueDate: string;
  customer: { name: string };
}

const STATUSES = ['', 'draft', 'sent', 'paid', 'overdue', 'void'];

export default function Invoices() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');

  const { data, loading, error } = useLoad<{ items: InvoiceRow[]; total: number }>(
    () =>
      api(`/invoices?limit=50${query ? `&search=${encodeURIComponent(query)}` : ''}${status ? `&status=${status}` : ''}`),
    [query, status]
  );

  return (
    <div>
      <PageHeader
        title="Invoices"
        subtitle={data ? `${data.total} total` : undefined}
        action={
          roleAtLeast(user?.role, 'accountant') && (
            <Link to="/app/invoices/new">
              <Button>New invoice</Button>
            </Link>
          )
        }
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(search);
        }}
        className="mb-4 flex gap-3"
      >
        <Input placeholder="Search by number or customer…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-40">
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s ? s[0].toUpperCase() + s.slice(1) : 'All statuses'}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="secondary">Search</Button>
      </form>

      {error && <Alert>{error}</Alert>}
      {loading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : data && data.items.length === 0 ? (
        <EmptyState title="No invoices found" subtitle="Try a different search or create a new invoice." />
      ) : (
        <Card>
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Number</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((inv) => (
                <tr key={inv.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link to={`/app/invoices/${inv.id}`} className="font-medium text-brand-600 hover:underline">
                      {inv.number}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{inv.customer?.name}</td>
                  <td className="px-4 py-3"><StatusBadge status={inv.status} /></td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(inv.dueDate)}</td>
                  <td className="px-4 py-3 text-right font-medium">{money(inv.total, inv.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
