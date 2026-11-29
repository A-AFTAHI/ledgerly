import { Link } from 'react-router-dom';

const ANNOUNCEMENT_HTML =
  'New: schedule recurring invoices and automatic payment reminders. <strong>Now in beta.</strong>';

export default function Landing() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-20">
      <div
        className="mb-8 rounded-md bg-brand-50 px-4 py-2 text-sm text-brand-700"
        dangerouslySetInnerHTML={{ __html: ANNOUNCEMENT_HTML }}
      />
      <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
        Invoicing and expenses, without the busywork.
      </h1>
      <p className="mt-6 max-w-xl text-lg text-slate-600">
        Ledgerly helps small teams send invoices, track expenses, and get paid faster — all in one
        simple workspace.
      </p>
      <div className="mt-10 flex gap-4">
        <Link to="/register" className="rounded-md bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700">
          Start free
        </Link>
        <Link to="/pricing" className="rounded-md border border-slate-300 bg-white px-5 py-2.5 font-medium text-slate-700 hover:bg-slate-50">
          See pricing
        </Link>
      </div>

      <div className="mt-20 grid gap-8 sm:grid-cols-3">
        {[
          ['Invoices', 'Create, send, and track invoices with automatic reminders.'],
          ['Expenses', 'Capture receipts and run a simple approval workflow.'],
          ['Payments', 'Record payments, credits, and coupons in one ledger.'],
        ].map(([title, body]) => (
          <div key={title} className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-semibold text-slate-900">{title}</h3>
            <p className="mt-2 text-sm text-slate-600">{body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
