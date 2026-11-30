import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, onUnauthorized, tokenStore } from '../api/client';
import type { User } from '../api/types';

interface AuthState {
  user: User | null;
  initialising: boolean;
  sessionMessage: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [initialising, setInitialising] = useState(() => Boolean(tokenStore.get()));
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  useEffect(() => {
    onUnauthorized(() => {
      setUser(null);
      qc.clear();
      setSessionMessage('Your session has ended. Please sign in again.');
    });
    if (tokenStore.get()) {
      api<User>('/api/auth/me/')
        .then(setUser)
        .catch(() => tokenStore.clear())
        .finally(() => setInitialising(false));
    }
    return () => onUnauthorized(null);
  }, [qc]);

  const login = useCallback(async (username: string, password: string) => {
    const res = await api<{ token: string; user: User }>('/api/auth/login/', {
      method: 'POST',
      body: { username, password },
    });
    tokenStore.set(res.token);
    setSessionMessage(null);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/api/auth/logout/', { method: 'POST' });
    } catch {
      /* token may already be invalid; sign out locally regardless */
    }
    tokenStore.clear();
    qc.clear();
    setUser(null);
  }, [qc]);

  const value = useMemo(
    () => ({ user, initialising, sessionMessage, login, logout }),
    [user, initialising, sessionMessage, login, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
