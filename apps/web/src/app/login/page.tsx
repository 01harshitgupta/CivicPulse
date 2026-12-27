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
    <div className="min-h-screen bg-navy-950 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-radial-grid opacity-35" />
      <div className="w-full max-w-md relative z-10">
        <div className="flex justify-center mb-8">
          <BrandLogo subtitle />
        </div>

        <div className="glass-panel rounded-2xl p-7">
          <div className="mb-6">
            <h1 className="text-xl font-bold text-white">Sign in to CivicPulse</h1>
            <p className="text-xs text-slate-400 mt-1">
              Manage civic complaints, departments, AI insights, and voice call logs.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email address</label>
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
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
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
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button type="submit" disabled={busy} className="btn-primary w-full py-2.5">
              <Lock className="h-4 w-4" />
              {busy ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/[0.08]" />
            <span className="text-[11px] uppercase tracking-wider text-slate-500">Local Demo Mode</span>
            <div className="h-px flex-1 bg-white/[0.08]" />
          </div>

          <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2 text-[11px] text-cyan-200">
              <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-400 mt-0.5" />
              <span>
                Clearly labelled local demo access for hackathon evaluation (no paid Supabase keys required).
              </span>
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

          <p className="mt-5 text-center text-xs text-slate-400">
            Need an account?{' '}
            <Link href="/register" className="text-cyan-400 hover:text-cyan-300 font-medium">
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
