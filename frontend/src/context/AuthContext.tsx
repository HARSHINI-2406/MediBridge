import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAccessToken } from '@/api/client';
import type { ApiResponse, AuthResponse, AuthUser, RoleName } from '@/types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  setSession: (auth: AuthResponse) => void;
  refreshSession: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
  hasRole: (role: RoleName) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const setSession = useCallback((auth: AuthResponse) => {
    setAccessToken(auth.accessToken);
    setUser(auth.user);
  }, []);

  const refreshSession = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const res = await api.post<ApiResponse<AuthResponse>>('/auth/refresh', {});
      const data = res.data?.data;
      if (data?.accessToken && data?.user) {
        setSession(data);
        return data.user;
      }
    } catch {
      setAccessToken(null);
      setUser(null);
    }
    return null;
  }, [setSession]);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout', {});
    } catch {
      // Clear local state regardless of network status
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  const hasRole = useCallback(
    (role: RoleName) => Boolean(user?.roles?.includes(role)),
    [user],
  );

  useEffect(() => {
    refreshSession().finally(() => setLoading(false));
  }, [refreshSession]);

  return (
    <AuthContext.Provider value={{ user, loading, setSession, refreshSession, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
