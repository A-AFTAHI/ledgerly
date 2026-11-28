import { api, ApiError } from '../../lib/api';
import { useLoad } from '../../lib/hooks';
import { formatDate } from '../../lib/format';
import { Card, PageHeader, Spinner, EmptyState } from '../../components/ui';

interface Stats {
  orgs: number;
  users: number;
  invoices: number;
  expenses: number;
}
interface Org {
  id: string;
  name: string;
  slug: string;
  plan: string;
  createdAt: string;
  _count: { users: number; invoices: number };
}

export default function Admin() {
  const stats = useLoad<Stats>(() => api('/admin/stats'), []);
  const orgs = useLoad<{ items: Org[] }>(() => api('/admin/orgs'), []);

  const forbidden = stats.error && (stats.error.toLowerCase().includes('forbidden') || stats.error.includes('403'));

  if (forbidden || (stats.error && !stats.loading && !stats.data)) {
    return (
      <div>
        <PageHeader title="Platform admin" />
        <EmptyState title="Not authorized" subtitle="This area is restricted to Ledgerly platform staff." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Platform admin" subtitle="Internal back-office" />
      {stats.loading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-4">
          <Stat label="Organizations" value={stats.data?.orgs} />
          <Stat label="Users" value={stats.data?.users} />
          <Stat label="Invoices" value={stats.data?.invoices} />
          <Stat label="Expenses" value={stats.data?.expenses} />
        </div>
      )}

      <div className="mt-8">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Organizations</h2>
        <Card>
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Users</th><th className="px-4 py-3">Invoices</th><th className="px-4 py-3">Created</th></tr>
            </thead>
            <tbody>
              {orgs.data?.items.map((o) => (
                <tr key={o.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-medium text-slate-800">{o.name}<div className="text-xs text-slate-400">{o.slug}</div></td>
                  <td className="px-4 py-3 capitalize text-slate-600">{o.plan}</td>
                  <td className="px-4 py-3 text-slate-600">{o._count.users}</td>
                  <td className="px-4 py-3 text-slate-600">{o._count.invoices}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value?: number }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value ?? '—'}</p>
    </Card>
  );
}
