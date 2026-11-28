import { useState } from 'react';
import { api } from '../../lib/api';
import { Button, Input, Textarea, Field, Alert, Card } from '../../components/ui';

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/public/contact', { method: 'POST', body: form });
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-6 py-16">
      <h1 className="text-3xl font-bold text-slate-900">Contact us</h1>
      <p className="mt-2 text-slate-600">We usually reply within one business day.</p>
      <Card className="mt-8 p-6">
        {sent ? (
          <Alert kind="success">Thanks! Your message has been sent.</Alert>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
            <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></Field>
            <Field label="Message"><Textarea rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required /></Field>
            <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Sending…' : 'Send message'}</Button>
          </form>
        )}
      </Card>
    </div>
  );
}
