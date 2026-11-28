import { useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/hooks';
import { money, formatDate } from '../../lib/format';
import { Spinner, StatusBadge, Alert } from '../../components/ui';

interface PublicInvoiceData {
  number: string;
  status: string;
  currency: string;
  issueDate: string;
  dueDate: string;
  subtotal: string;
  tax: string;
  total: string;
  notes: string | null;
  customer: { name: string; email: string };
  org: { name: string };
  lineItems: { id: string; description: string; quantity: number; unitPrice: string; amount: string }[];
}

export default function PublicInvoice() {
  const { token = '' } = useParams();
  const { data, loading, error } = useLoad<PublicInvoiceData>(() => api(`/public/invoices/${token}`), [token]);

  if (loading) return <div className="flex min-h-screen items-center justify-center"><Spinner className="h-8 w-8" /></div>;
  if (error || !data) return <div className="mx-auto max-w-lg px-6 py-20"><Alert>{error || 'Invoice not found'}</Alert></div>;

  return (
    <div className="min-h-screen bg-slate-100 py-10">
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-lg font-semibold text-slate-900">{data.org.name}</div>
            <div className="mt-1 text-sm text-slate-500">Invoice {data.number}</div>
          </div>
          <StatusBadge status={data.status} />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-slate-400">Billed to</div>
            <div className="font-medium text-slate-800">{data.customer.name}</div>
            <div className="text-slate-500">{data.customer.email}</div>
          </div>
          <div className="text-right">
            <div className="text-slate-400">Issued {formatDate(data.issueDate)}</div>
            <div className="text-slate-400">Due {formatDate(data.dueDate)}</div>
          </div>
        </div>

        <table className="mt-8 w-full text-sm">
          <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
            <tr><th className="py-2">Description</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Unit</th><th className="py-2 text-right">Amount</th></tr>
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
          <div className="text-lg font-semibold text-slate-900">Total: {money(data.total, data.currency)}</div>
        </div>
        {data.notes && <p className="mt-6 border-t border-slate-200 pt-4 text-sm text-slate-600">{data.notes}</p>}
      </div>
    </div>
  );
}
