import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import AuthShell from '../../components/AuthShell';
import { Button, Input, Field, Alert } from '../../components/ui';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/auth/password/reset-request', { method: 'POST', body: { email } });
    } finally {
      setBusy(false);
      setSent(true);
    }
  }

  return (
    <AuthShell title="Reset your password" subtitle="We'll email you a reset link.">
      {sent ? (
        <div className="space-y-4">
          <Alert kind="success">
            If an account exists for that email, a reset link has been sent. Check Mailpit at
            {' '}
            <a className="underline" href="http://localhost:8025" target="_blank" rel="noreferrer">
              localhost:8025
            </a>
            .
          </Alert>
          <Link to="/login" className="block text-center text-sm text-brand-600 hover:underline">
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </Field>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
