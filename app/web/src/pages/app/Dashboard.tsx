import { Link } from 'react-router-dom';
import { gql } from '../../lib/api';
import { useLoad } from '../../lib/hooks';
import { useAuth } from '../../lib/auth';
import { money, formatDate } from '../../lib/format';
import { Card, PageHeader, Spinner, StatusBadge, Alert } from '../../components/ui';

interface DashboardData {
  dashboard: {
    invoiceCount: number;
    customerCount: number;
    outstandingTotal: string;
    paidTotal: string;
    pendingExpenses: number;
  };
  recentInvoices: {
    id: string;
    number: string;
    status: string;
    total: string;
    currency: string;
    dueDate: string;
  }[];
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data, loading, error } = useLoad<DashboardData>(
    () =>
      gql<DashboardData>(`{
        dashboard { invoiceCount customerCount outstandingTotal paidTotal pendingExpenses }
        recentInvoices(limit: 6) { id number status total currency dueDate }
      }`),
    []
  );

  const stats = data?.dashboard;

  return (
    <div>
      <PageHeader title={`Welcome, ${user?.name?.split(' ')[0] || ''}`} subtitle={user?.organization?.name} />
      {error && <Alert>{error}</Alert>}
      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-8 w-8" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Outstanding" value={money(stats?.outstandingTotal || 0)} />
            <Stat label="Paid" value={money(stats?.paidTotal || 0)} />
            <Stat label="Invoices" value={String(stats?.invoiceCount ?? 0)} />
            <Stat label="Pending expenses" value={String(stats?.pendingExpenses ?? 0)} />
          </div>

          <div className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Recent invoices</h2>
              <Link to="/app/invoices" className="text-sm text-brand-600 hover:underline">
                View all
              </Link>
            </div>
            <Card>
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Number</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Due</th>
                    <th className="px-4 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.recentInvoices.map((inv) => (
                    <tr key={inv.id} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-3">
                        <Link to={`/app/invoices/${inv.id}`} className="font-medium text-brand-600 hover:underline">
                          {inv.number}
                        </Link>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={inv.status} /></td>
                      <td className="px-4 py-3 text-slate-500">{formatDate(inv.dueDate)}</td>
                      <td className="px-4 py-3 text-right font-medium">{money(inv.total, inv.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
    </Card>
  );
}
