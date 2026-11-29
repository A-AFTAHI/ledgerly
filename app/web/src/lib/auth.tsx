import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from './api';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  plan: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'owner' | 'admin' | 'accountant' | 'employee' | string;
  avatarUrl: string | null;
  orgId: string;
  twoFactorEnabled: boolean;
  organization?: Organization;
}

interface LoginResult {
  twoFactorRequired?: boolean;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<LoginResult>;
  verifyTwoFactor: (token: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    try {
      const me = await api<User>('/auth/me');
      setUser(me);
    } catch {
      setUser(null);
    }
  }

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string, remember?: boolean): Promise<LoginResult> {
    const res = await api<User & LoginResult & { apiToken?: string }>('/auth/login', {
      method: 'POST',
      body: { email, password, remember },
    });
    if ((res as LoginResult).twoFactorRequired) return { twoFactorRequired: true };
    if (res.apiToken) {
      localStorage.setItem('ledgerly_token', res.apiToken);
    }
    setUser(res as User);
    return {};
  }

  async function verifyTwoFactor(token: string): Promise<void> {
    const res = await api<User>('/auth/2fa/verify', { method: 'POST', body: { token } });
    setUser(res);
  }

  async function logout(): Promise<void> {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      /* ignore */
    }
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, verifyTwoFactor, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function roleAtLeast(role: string | undefined, min: 'owner' | 'admin' | 'accountant' | 'employee'): boolean {
  const rank: Record<string, number> = { employee: 1, accountant: 2, admin: 3, owner: 4 };
  return (rank[role || ''] || 0) >= rank[min];
}

export { ApiError };
