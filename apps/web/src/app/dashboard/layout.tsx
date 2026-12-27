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
      <div className="min-h-screen bg-navy-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-400 text-sm">
          <div className="h-8 w-8 rounded-full border-2 border-cyan-500/30 border-t-cyan-400 animate-spin" />
          Verifying session…
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 border-r border-white/[0.07] bg-navy-900/95 backdrop-blur-xl flex flex-col transition-transform duration-200',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="flex h-16 items-center justify-between px-5 border-b border-white/[0.07]">
          <BrandLogo href="/dashboard" subtitle />
          <button
            type="button"
            className="lg:hidden text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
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
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                  active
                    ? 'bg-gradient-to-r from-blue-600/25 to-cyan-500/15 text-cyan-200 border border-cyan-500/25'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
                )}
              >
                <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-cyan-400' : 'text-slate-500')} />
                {item.label}
              </Link>
            );
          })}

          <div className="pt-4 mt-4 border-t border-white/[0.07]">
            <Link
              href="/voice-demo"
              className="flex items-center gap-3 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-3 py-2.5 text-sm font-medium text-cyan-200 hover:bg-cyan-500/20 transition"
            >
              <Mic className="h-4 w-4 text-cyan-400" />
              Voice AI Simulator
            </Link>
          </div>
        </nav>

        <div className="border-t border-white/[0.07] p-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-xs font-bold text-white shrink-0">
              {user.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">{user.fullName}</div>
              <div className="text-[10px] font-mono uppercase tracking-wide text-slate-400">
                {user.role.replace('_', ' ')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-slate-300 hover:bg-rose-500/15 hover:text-rose-200 hover:border-rose-500/30 transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-white/[0.07] bg-navy-950/85 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden btn-ghost p-2"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate">
              <div className="text-sm font-semibold text-white truncate">
                {organization?.name ?? 'CivicPulse Council'}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {organization?.countryCode} · Languages: {organization?.supportedLanguages.join(', ').toUpperCase()} · Emergency: {organization?.emergencyNumber}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className={cn(
                'hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
                authMode === 'supabase'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  authMode === 'supabase' ? 'bg-emerald-400' : 'bg-amber-400'
                )}
              />
              {authMode === 'supabase' ? 'Supabase Connected' : 'Local Demo Mode'}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
