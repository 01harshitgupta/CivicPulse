'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { useAuth } from '@/lib/auth-context';

export default function LoginPage() {
  const router = useRouter();
  const { login, demoLogin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async (role: 'org_admin' | 'operator') => {
    setError(null);
    setBusy(true);
    try {
      await demoLogin(role);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login unavailable');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-7">
          <BrandLogo subtitle />
        </div>

        <div className="surface-card p-7">
          <div className="mb-6">
            <h1 className="font-serif text-2xl font-medium text-ink-950">Sign in to operations</h1>
            <p className="text-xs text-ink-500 mt-1">
              Manage civic complaints, departments, map clusters, and voice call logs.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-ink-700 mb-1.5">Email address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@civicpulse.demo"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-700 mb-1.5">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field"
              />
            </div>

            {error && (
              <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900">
                {error}
              </div>
            )}

            <button type="submit" disabled={busy} className="btn-primary w-full py-2.5">
              <Lock className="h-4 w-4" />
              {busy ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-paper-300" />
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-500">Local Demo Mode</span>
            <div className="h-px flex-1 bg-paper-300" />
          </div>

          <div className="rounded-md border border-paper-300 bg-paper-50 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2 text-[11px] text-ink-600">
              <ShieldCheck className="h-4 w-4 shrink-0 text-civic-600 mt-0.5" />
              <span>Clearly labelled local demo access for evaluation (no Supabase keys needed).</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemo('org_admin')}
                className="btn-secondary py-2 text-xs"
              >
                Demo Admin
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemo('operator')}
                className="btn-secondary py-2 text-xs"
              >
                Demo Operator
              </button>
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-ink-500">
            Need an account?{' '}
            <Link href="/register" className="text-civic-600 hover:underline font-medium">
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
