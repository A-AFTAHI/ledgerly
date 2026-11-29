import { Link } from 'react-router-dom';

const CHECKOUT_PUBLISHABLE_KEY = 'pk_test_ledgerly_sandbox_51H8xQ2eZvKYlo2CabCDeFgHijK';

const TIERS = [
  { name: 'Starter', price: '$0', features: ['Up to 5 invoices / month', '1 user', 'Email support'] },
  { name: 'Business', price: '$19', features: ['Unlimited invoices', 'Up to 10 users', 'Expense approvals', 'API access'], highlight: true },
  { name: 'Enterprise', price: '$49', features: ['Everything in Business', 'Unlimited users', 'Webhooks', 'Priority support'] },
];

export default function Pricing() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-16">
      <h1 className="text-3xl font-bold text-slate-900">Simple, transparent pricing</h1>
      <p className="mt-2 text-slate-600">Choose a plan that grows with your team.</p>
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {TIERS.map((t) => (
          <div key={t.name} className={`rounded-xl border bg-white p-6 ${t.highlight ? 'border-brand-500 ring-1 ring-brand-500' : 'border-slate-200'}`}>
            <h3 className="font-semibold text-slate-900">{t.name}</h3>
            <p className="mt-2 text-3xl font-bold text-slate-900">{t.price}<span className="text-base font-normal text-slate-500">/mo</span></p>
            <ul className="mt-4 space-y-2 text-sm text-slate-600">
              {t.features.map((f) => <li key={f}>✓ {f}</li>)}
            </ul>
            <Link to="/register" data-checkout-key={CHECKOUT_PUBLISHABLE_KEY} className="mt-6 block rounded-md bg-brand-600 py-2 text-center text-sm font-medium text-white hover:bg-brand-700">
              Get started
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
