import { Routes, Route, Navigate } from 'react-router-dom';

import PublicLayout from './components/PublicLayout';
import AppLayout from './components/AppLayout';
import RequireAuth from './components/RequireAuth';

import Landing from './pages/public/Landing';
import Pricing from './pages/public/Pricing';
import Help from './pages/public/Help';
import HelpArticle from './pages/public/HelpArticle';
import Contact from './pages/public/Contact';
import PublicInvoice from './pages/public/PublicInvoice';
import NotFound from './pages/public/NotFound';

import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import TwoFactor from './pages/auth/TwoFactor';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import AcceptInvite from './pages/auth/AcceptInvite';

import Dashboard from './pages/app/Dashboard';
import Invoices from './pages/app/Invoices';
import InvoiceNew from './pages/app/InvoiceNew';
import InvoiceDetail from './pages/app/InvoiceDetail';
import Customers from './pages/app/Customers';
import Expenses from './pages/app/Expenses';
import Team from './pages/app/Team';
import Settings from './pages/app/Settings';
import Admin from './pages/app/Admin';

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/help" element={<Help />} />
        <Route path="/help/:slug" element={<HelpArticle />} />
        <Route path="/contact" element={<Contact />} />
      </Route>

      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/2fa" element={<TwoFactor />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/invite/:token" element={<AcceptInvite />} />
      <Route path="/i/:token" element={<PublicInvoice />} />
      <Route path="/admin" element={<Navigate to="/app/admin" replace />} />

      <Route
        path="/app"
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="invoices" element={<Invoices />} />
        <Route path="invoices/new" element={<InvoiceNew />} />
        <Route path="invoices/:id" element={<InvoiceDetail />} />
        <Route path="customers" element={<Customers />} />
        <Route path="expenses" element={<Expenses />} />
        <Route path="team" element={<Team />} />
        <Route path="settings" element={<Settings />} />
        <Route path="admin" element={<Admin />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
