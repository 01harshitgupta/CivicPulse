'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Organization, User } from '@civicpulse/shared';
import { apiRequest, getStoredToken, setStoredToken } from './api';

interface AuthContextValue {
  user: User | null;
  organization: Organization | null;
  authMode: 'supabase' | 'local_demo_jwt';
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  demoLogin: (role?: 'org_admin' | 'operator') => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [authMode, setAuthMode] = useState<'supabase' | 'local_demo_jwt'>('local_demo_jwt');
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setOrganization(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{
        user: User;
        organization: Organization;
        authMode: 'supabase' | 'local_demo_jwt';
      }>('/api/auth/me');
      setUser(data.user);
      setOrganization(data.organization);
      setAuthMode(data.authMode);
    } catch {
      setStoredToken(null);
      setUser(null);
      setOrganization(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiRequest<{
      token: string;
      user: User;
      organization: Organization;
      authMode: 'supabase' | 'local_demo_jwt';
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuth: true,
    });
    setStoredToken(data.token);
    setUser(data.user);
    setOrganization(data.organization);
    setAuthMode(data.authMode);
  }, []);

  const register = useCallback(async (fullName: string, email: string, password: string) => {
    const data = await apiRequest<{
      token: string;
      user: User;
      organization: Organization;
      authMode: 'supabase' | 'local_demo_jwt';
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password, role: 'org_admin' }),
      skipAuth: true,
    });
    setStoredToken(data.token);
    setUser(data.user);
    setOrganization(data.organization);
    setAuthMode(data.authMode);
  }, []);

  const demoLogin = useCallback(async (role: 'org_admin' | 'operator' = 'org_admin') => {
    const data = await apiRequest<{
      token: string;
      user: User;
      organization: Organization;
      authMode: 'supabase' | 'local_demo_jwt';
    }>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
      skipAuth: true,
    });
    setStoredToken(data.token);
    setUser(data.user);
    setOrganization(data.organization);
    setAuthMode(data.authMode);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network error
    }
    setStoredToken(null);
    setUser(null);
    setOrganization(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, organization, authMode, loading, login, register, demoLogin, logout, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
