import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../services/api';

export type VaultUser = {
  id: string;
  fullName: string;
  email: string;
  role: 'user' | 'admin';
  plan: 'free' | 'pro' | 'premium';
  mfaEnabled: boolean;
  createdAt?: string;
};

type AuthContextValue = {
  user: VaultUser | null;
  vaultKey: CryptoKey | null;
  loading: boolean;
  setUser: (user: VaultUser | null) => void;
  setVaultKey: (key: CryptoKey | null) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<VaultUser | null>(null);
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const result = await api<{ user: VaultUser }>('/auth/me');
      setUser(result.user);
    } catch {
      setUser(null);
      setVaultKey(null);
    }
  };

  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, []);

  const logout = async () => {
    try { await api('/auth/logout', { method: 'POST', body: JSON.stringify({}) }); }
    finally { setUser(null); setVaultKey(null); }
  };

  const value = useMemo(() => ({ user, vaultKey, loading, setUser, setVaultKey, refreshUser, logout }), [user, vaultKey, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
