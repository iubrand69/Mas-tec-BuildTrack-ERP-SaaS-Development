'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ThemePreference } from '@buildtrack/shared';
import { apiFetch, getStoredToken, setStoredToken } from '@/lib/api';
import { useTheme } from './ThemeContext';

export interface UserSession {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  isSuperAdmin: boolean;
  mustChangePassword?: boolean;
  themePreference?: ThemePreference;
  companyId: string | null;
  company: {
    id: string;
    code: string;
    name: string;
    gstin?: string | null;
    stateCode: string;
    currency: string;
    logoUrl?: string | null;
    status: string;
  } | null;
  role: {
    id: string;
    name: string;
    permissions: string[];
  } | null;
}

interface AuthContextValue {
  user: UserSession | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  registerCompany: (
    payload: Record<string, unknown>,
  ) => Promise<{ pendingApproval?: boolean; message?: string }>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  applyAuthSession: (accessToken: string, updatedUser: UserSession) => void;
  hasPermission: (perm: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { syncWithAccount } = useTheme();
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const profile = await apiFetch<UserSession>('/auth/me');
      setUser(profile);
      await syncWithAccount(profile.themePreference, false);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [syncWithAccount]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{ accessToken: string; user: UserSession }>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
    );
    setStoredToken(res.accessToken);
    setUser(res.user);
    await syncWithAccount(res.user.themePreference, true);
  };

  const applyAuthSession = useCallback(
    (accessToken: string, updatedUser: UserSession) => {
      setStoredToken(accessToken);
      setUser(updatedUser);
    },
    [],
  );

  const registerCompany = async (payload: Record<string, unknown>) => {
    const res = await apiFetch<{
      accessToken?: string;
      user?: UserSession;
      pendingApproval?: boolean;
      message?: string;
    }>('/auth/register-company', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.accessToken && res.user) {
      setStoredToken(res.accessToken);
      setUser(res.user);
      await syncWithAccount(res.user.themePreference, true);
    }
    return { pendingApproval: res.pendingApproval, message: res.message };
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
  };

  const hasPermission = (perm: string) => {
    if (!user) return false;
    if (user.isSuperAdmin) return true;
    return user.role?.permissions?.includes(perm) ?? false;
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, registerCompany, logout, refreshProfile, applyAuthSession, hasPermission }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
