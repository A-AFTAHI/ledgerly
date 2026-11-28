export default function App() {
  return (
    <div className="min-h-full bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-brand-500" />
            <span className="text-lg font-semibold text-slate-900">Ledgerly</span>
          </div>
          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="/pricing" className="hover:text-slate-900">Pricing</a>
            <a href="/help" className="hover:text-slate-900">Help</a>
            <a href="/contact" className="hover:text-slate-900">Contact</a>
            <a
              href="/login"
              className="rounded-md bg-brand-600 px-3 py-1.5 text-white hover:bg-brand-700"
            >
              Sign in
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-20">
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Invoicing and expenses, without the busywork.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-slate-600">
          Ledgerly helps small teams send invoices, track expenses, and get paid faster — all in
          one simple workspace.
        </p>
        <div className="mt-10 flex gap-4">
          <a
            href="/signup"
            className="rounded-md bg-brand-600 px-5 py-2.5 font-medium text-white hover:bg-brand-700"
          >
            Start free
          </a>
          <a
            href="/pricing"
            className="rounded-md border border-slate-300 bg-white px-5 py-2.5 font-medium text-slate-700 hover:bg-slate-50"
          >
            See pricing
          </a>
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
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-6 py-8 text-sm text-slate-500">
          © {new Date().getFullYear()} Ledgerly. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
