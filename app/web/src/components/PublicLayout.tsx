import { Link, Outlet } from 'react-router-dom';

export default function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-brand-500" />
            <span className="text-lg font-semibold text-slate-900">Ledgerly</span>
          </Link>
          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
            <Link to="/pricing" className="hover:text-slate-900">Pricing</Link>
            <Link to="/help" className="hover:text-slate-900">Help</Link>
            <Link to="/contact" className="hover:text-slate-900">Contact</Link>
            <Link to="/login" className="rounded-md bg-brand-600 px-3 py-1.5 text-white hover:bg-brand-700">
              Sign in
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-6 py-8 text-sm text-slate-500">
          © {new Date().getFullYear()} Ledgerly. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
