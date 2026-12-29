'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Brain,
  Building2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Mic,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/complaints', label: 'Complaints', icon: ClipboardList },
  { href: '/dashboard/map', label: 'Interactive Map', icon: MapIcon },
  { href: '/dashboard/departments', label: 'Departments', icon: Building2 },
  { href: '/dashboard/citizens', label: 'Citizens', icon: Users },
  { href: '/dashboard/ai-insights', label: 'AI Insights', icon: Brain },
  { href: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, organization, authMode, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-paper-100 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-ink-500 text-xs font-mono">
          <div className="h-6 w-6 rounded-full border-2 border-paper-300 border-t-ink-900 animate-spin" />
          VERIFYING SESSION…
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-paper-100 text-ink-950 flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-ink-950/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* High-contrast architectural ink sidebar */}
      <aside
        className={cn(
          'fixed lg:sticky top-0 left-0 z-50 h-screen w-60 shrink-0 bg-ink-950 text-paper-200 flex flex-col border-r border-ink-900 transition-transform duration-200',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="flex h-16 items-center justify-between px-5 border-b border-white/10">
          <BrandLogo href="/dashboard" subtitle tone="light" />
          <button
            type="button"
            className="lg:hidden text-ink-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  'flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] font-medium transition',
                  active
                    ? 'bg-white text-ink-950 shadow-sm'
                    : 'text-ink-400 hover:text-white hover:bg-white/[0.06]'
                )}
              >
                <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-civic-600' : 'text-ink-500')} />
                {item.label}
              </Link>
            );
          })}

          <div className="pt-4 mt-4 border-t border-white/10 space-y-1.5">
            <Link
              href="/track"
              className="flex items-center gap-2.5 rounded-md border border-white/15 bg-white/[0.04] px-3 py-2 text-[13px] font-medium text-paper-100 hover:bg-white/[0.1] transition"
            >
              <ClipboardList className="h-4 w-4 text-civic-300" />
              Public Tracker
            </Link>
            <Link
              href="/voice-demo"
              className="flex items-center gap-2.5 rounded-md border border-white/15 bg-white/[0.04] px-3 py-2 text-[13px] font-medium text-paper-100 hover:bg-white/[0.1] transition"
            >
              <Mic className="h-4 w-4 text-emerald-400" />
              Voice Simulator
            </Link>
          </div>
        </nav>

        <div className="border-t border-white/10 p-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded bg-civic-600 flex items-center justify-center text-xs font-semibold text-white shrink-0">
              {user.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-white truncate">{user.fullName}</div>
              <div className="text-[10px] font-mono uppercase tracking-wide text-ink-400">
                {user.role.replace('_', ' ')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-md border border-white/15 bg-transparent px-3 py-1.5 text-xs text-ink-300 hover:bg-white/10 hover:text-white transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-paper-300 bg-paper-50/95 backdrop-blur-sm px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden btn-ghost p-2"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate">
              <div className="text-sm font-semibold text-ink-950 truncate">
                {organization?.name ?? 'CivicPulse Council'}
              </div>
              <div className="text-[11px] font-mono text-ink-500 truncate">
                {organization?.countryCode} · {organization?.supportedLanguages.join('/').toUpperCase()} · SOS {organization?.emergencyNumber}
              </div>
            </div>
          </div>

          <span
            className={cn(
              'hidden sm:inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[11px] font-mono font-medium',
              authMode === 'supabase'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                : 'border-amber-300 bg-amber-50 text-amber-900'
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                authMode === 'supabase' ? 'bg-emerald-600' : 'bg-amber-600'
              )}
            />
            {authMode === 'supabase' ? 'SUPABASE LIVE' : 'LOCAL DEMO MODE'}
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
