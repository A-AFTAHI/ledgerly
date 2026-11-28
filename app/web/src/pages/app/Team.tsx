import { useState } from 'react';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/hooks';
import { useAuth, roleAtLeast } from '../../lib/auth';
import { Button, Card, PageHeader, Input, Select, Field, Spinner, Alert } from '../../components/ui';

interface Member {
  id: string;
  name: string;
  email: string;
  role: string;
  lastLoginAt: string | null;
}

const ROLES = ['owner', 'admin', 'accountant', 'employee'];

export default function Team() {
  const { user } = useAuth();
  const canManage = roleAtLeast(user?.role, 'admin');
  const { data, loading, error, reload } = useLoad<{ items: Member[] }>(() => api('/team'), []);
  const [invite, setInvite] = useState({ email: '', role: 'employee' });
  const [notice, setNotice] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setNotice('');
    setBusy(true);
    try {
      await api('/team/invite', { method: 'POST', body: invite });
      setNotice(`Invitation sent to ${invite.email}. Check Mailpit at localhost:8025.`);
      setInvite({ email: '', role: 'employee' });
      await reload();
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(id: string, role: string) {
    try {
      await api(`/team/${id}/role`, { method: 'PATCH', body: { role } });
      await reload();
    } catch (e2) {
      setErr((e2 as Error).message);
    }
  }

  async function remove(id: string) {
    try {
      await api(`/team/${id}`, { method: 'DELETE' });
      await reload();
    } catch (e2) {
      setErr((e2 as Error).message);
    }
  }

  return (
    <div>
      <PageHeader title="Team" subtitle={data ? `${data.items.length} members` : undefined} />
      {err && <div className="mb-4"><Alert>{err}</Alert></div>}

      {canManage && (
        <Card className="mb-6 p-5">
          <h3 className="mb-3 font-semibold text-slate-900">Invite a teammate</h3>
          {notice && <div className="mb-3"><Alert kind="success">{notice}</Alert></div>}
          <form onSubmit={sendInvite} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <Field label="Email"><Input type="email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} required /></Field>
            </div>
            <div className="w-40">
              <Field label="Role">
                <Select value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}>
                  {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                </Select>
              </Field>
            </div>
            <Button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send invite'}</Button>
          </form>
        </Card>
      )}

      {loading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : (
        <Card>
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                {canManage && <th className="px-4 py-3"></th>}
              </tr>
            </thead>
            <tbody>
              {data?.items.map((m) => (
                <tr key={m.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-medium text-slate-800">{m.name}{m.id === user?.id && <span className="ml-2 text-xs text-slate-400">(you)</span>}</td>
                  <td className="px-4 py-3 text-slate-600">{m.email}</td>
                  <td className="px-4 py-3">
                    {canManage && m.id !== user?.id ? (
                      <Select value={m.role} onChange={(e) => changeRole(m.id, e.target.value)} className="w-36">
                        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </Select>
                    ) : (
                      <span className="capitalize text-slate-700">{m.role}</span>
                    )}
                  </td>
                  {canManage && (
                    <td className="px-4 py-3 text-right">
                      {m.id !== user?.id && (
                        <button onClick={() => remove(m.id)} className="text-sm text-red-600 hover:underline">Remove</button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
