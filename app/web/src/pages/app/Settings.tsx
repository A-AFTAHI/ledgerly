import { useState } from 'react';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/hooks';
import { useAuth, roleAtLeast } from '../../lib/auth';
import { formatDate } from '../../lib/format';
import { Button, Card, PageHeader, Input, Textarea, Field, Spinner, Alert } from '../../components/ui';

const TABS = ['Profile', 'Security', 'API keys'] as const;
type Tab = (typeof TABS)[number];

export default function Settings() {
  const [tab, setTab] = useState<Tab>('Profile');
  return (
    <div>
      <PageHeader title="Settings" />
      <div className="mb-6 flex gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium ${tab === t ? 'border-b-2 border-brand-600 text-brand-700' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 'Profile' && <ProfileTab />}
      {tab === 'Security' && <SecurityTab />}
      {tab === 'API keys' && <ApiKeysTab />}
    </div>
  );
}

function ProfileTab() {
  const { refresh } = useAuth();
  const { data, loading, reload } = useLoad<{ name: string; bioMarkdown: string | null; bioHtml: string | null }>(() => api('/profile'), []);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [msg, setMsg] = useState('');
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '' });
  const [pwdMsg, setPwdMsg] = useState('');

  if (loading) return <Spinner className="h-6 w-6" />;
  if (data && name === '' && bio === '' && !msg) {
    // initialize once
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    await api('/profile', { method: 'PATCH', body: { name: name || data?.name, bioMarkdown: bio || data?.bioMarkdown || '' } });
    await refresh();
    await reload();
    setMsg('Profile updated.');
  }
  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdMsg('');
    try {
      await api('/profile/password', { method: 'POST', body: pwd });
      setPwd({ currentPassword: '', newPassword: '' });
      setPwdMsg('Password changed.');
    } catch (err) {
      setPwdMsg((err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <form onSubmit={save} className="space-y-4">
          {msg && <Alert kind="success">{msg}</Alert>}
          <Field label="Name"><Input defaultValue={data?.name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Bio" hint="Markdown supported (bold, italic, links).">
            <Textarea rows={3} defaultValue={data?.bioMarkdown || ''} onChange={(e) => setBio(e.target.value)} />
          </Field>
          {data?.bioHtml && (
            <div className="rounded-md bg-slate-50 p-3 text-sm text-slate-700" dangerouslySetInnerHTML={{ __html: data.bioHtml }} />
          )}
          <div className="text-right"><Button type="submit">Save profile</Button></div>
        </form>
      </Card>

      <Card className="p-5">
        <h3 className="mb-3 font-semibold text-slate-900">Change password</h3>
        <form onSubmit={changePassword} className="space-y-4">
          {pwdMsg && <Alert kind={pwdMsg.includes('changed') ? 'success' : 'error'}>{pwdMsg}</Alert>}
          <Field label="Current password"><Input type="password" value={pwd.currentPassword} onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })} required /></Field>
          <Field label="New password" hint="At least 8 characters."><Input type="password" value={pwd.newPassword} onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })} required /></Field>
          <div className="text-right"><Button type="submit" variant="secondary">Update password</Button></div>
        </form>
      </Card>
    </div>
  );
}

function SecurityTab() {
  const { refresh } = useAuth();
  const { data, loading, reload } = useLoad<{ twoFactorEnabled: boolean }>(() => api('/profile'), []);
  const [setup, setSetup] = useState<{ secret: string; otpauth: string } | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');

  if (loading) return <Spinner className="h-6 w-6" />;

  async function begin() {
    setMsg('');
    const res = await api<{ secret: string; otpauth: string }>('/auth/2fa/setup', { method: 'POST' });
    setSetup(res);
  }
  async function enable(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/auth/2fa/enable', { method: 'POST', body: { token: code } });
      setSetup(null);
      setCode('');
      await refresh();
      await reload();
      setMsg('Two-factor authentication enabled.');
    } catch (err) {
      setMsg((err as Error).message);
    }
  }
  async function disable() {
    await api('/auth/2fa/disable', { method: 'POST' });
    await refresh();
    await reload();
    setMsg('Two-factor authentication disabled.');
  }

  return (
    <Card className="p-5">
      <h3 className="mb-1 font-semibold text-slate-900">Two-factor authentication</h3>
      <p className="mb-4 text-sm text-slate-500">Add a time-based one-time code to your sign-in.</p>
      {msg && <div className="mb-4"><Alert kind={msg.includes('Invalid') ? 'error' : 'success'}>{msg}</Alert></div>}

      {data?.twoFactorEnabled ? (
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-green-700">Enabled</span>
          <Button variant="danger" onClick={disable}>Disable</Button>
        </div>
      ) : setup ? (
        <form onSubmit={enable} className="space-y-4">
          <div className="rounded-md bg-slate-50 p-3 text-sm">
            <p className="mb-2 text-slate-600">Add this secret to your authenticator app:</p>
            <code className="block break-all font-mono text-xs text-slate-800">{setup.secret}</code>
            <code className="mt-2 block break-all font-mono text-xs text-slate-400">{setup.otpauth}</code>
          </div>
          <Field label="Enter the 6-digit code"><Input value={code} onChange={(e) => setCode(e.target.value)} required /></Field>
          <div className="text-right"><Button type="submit">Enable 2FA</Button></div>
        </form>
      ) : (
        <Button onClick={begin}>Set up 2FA</Button>
      )}
    </Card>
  );
}

function ApiKeysTab() {
  const { user } = useAuth();
  const canManage = roleAtLeast(user?.role, 'admin');
  const { data, loading, reload } = useLoad<{ items: { id: string; name: string; prefix: string; scopes: string; lastUsedAt: string | null; revokedAt: string | null }[] }>(() => api('/api-keys'), []);
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<string[]>(['read']);
  const [created, setCreated] = useState('');

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await api<{ key: string }>('/api-keys', { method: 'POST', body: { name, scopes } });
    setCreated(res.key);
    setName('');
    await reload();
  }
  async function revoke(id: string) {
    await api(`/api-keys/${id}`, { method: 'DELETE' });
    await reload();
  }

  return (
    <div className="space-y-6">
      {created && (
        <Alert kind="success">
          <div className="font-medium">New API key (copy it now — it won't be shown again):</div>
          <code className="mt-1 block break-all font-mono text-xs">{created}</code>
        </Alert>
      )}
      {canManage && (
        <Card className="p-5">
          <form onSubmit={create} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[180px]"><Field label="Key name"><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field></div>
            <label className="flex items-center gap-2 pb-2 text-sm text-slate-600">
              <input type="checkbox" checked={scopes.includes('write')} onChange={(e) => setScopes(e.target.checked ? ['read', 'write'] : ['read'])} />
              Allow write
            </label>
            <Button type="submit">Create key</Button>
          </form>
        </Card>
      )}
      {loading ? (
        <Spinner className="h-6 w-6" />
      ) : (
        <Card>
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Prefix</th><th className="px-4 py-3">Scopes</th><th className="px-4 py-3">Last used</th><th className="px-4 py-3"></th></tr>
            </thead>
            <tbody>
              {data?.items.map((k) => (
                <tr key={k.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-medium text-slate-800">{k.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{k.prefix}…</td>
                  <td className="px-4 py-3 text-slate-600">{k.scopes}</td>
                  <td className="px-4 py-3 text-slate-500">{k.lastUsedAt ? formatDate(k.lastUsedAt) : 'never'}</td>
                  <td className="px-4 py-3 text-right">
                    {k.revokedAt ? <span className="text-xs text-slate-400">revoked</span> : canManage && <button onClick={() => revoke(k.id)} className="text-sm text-red-600 hover:underline">Revoke</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
