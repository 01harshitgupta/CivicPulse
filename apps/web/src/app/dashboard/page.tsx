'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Inbox,
  MapPin,
  PhoneCall,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsOverview, CategoryStat, HotspotPoint, TrendPoint } from '@civicpulse/shared';
import { CategoryBadge, DemoNoticeBanner, PriorityBadge, StatusBadge } from '@/components/ui/Badges';
import { apiRequest } from '@/lib/api';
import { formatRelativeDate } from '@/lib/utils';

export default function DashboardOverviewPage() {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [categories, setCategories] = useState<CategoryStat[]>([]);
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [hotspots, setHotspots] = useState<HotspotPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<AnalyticsOverview>('/api/analytics/overview'),
      apiRequest<{ data: CategoryStat[] }>('/api/analytics/categories'),
      apiRequest<{ data: TrendPoint[] }>('/api/analytics/trends?days=14'),
      apiRequest<{ data: HotspotPoint[] }>('/api/analytics/hotspots'),
    ])
      .then(([ov, cat, tr, hs]) => {
        setOverview(ov);
        setCategories(cat.data.filter((c) => c.count > 0));
        setTrends(tr.data);
        setHotspots(hs.data.slice(0, 6));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load overview'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="surface-card h-28 animate-pulse bg-navy-900/60" />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="surface-card lg:col-span-2 h-80 animate-pulse bg-navy-900/60" />
          <div className="surface-card h-80 animate-pulse bg-navy-900/60" />
        </div>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-200">
        {error || 'Unable to load dashboard analytics.'}
      </div>
    );
  }

  const kpis = [
    { label: 'Total Complaints', value: overview.totalComplaints, icon: Inbox, accent: 'text-blue-400' },
    { label: 'Pending Review', value: overview.pendingComplaints, icon: Clock, accent: 'text-sky-400' },
    { label: 'In Progress', value: overview.inProgressComplaints, icon: Flame, accent: 'text-amber-400' },
    { label: 'Resolved', value: overview.resolvedComplaints, icon: CheckCircle2, accent: 'text-emerald-400' },
    { label: 'Urgent (High/Crit)', value: overview.urgentComplaints, icon: AlertTriangle, accent: 'text-rose-400' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Operations Overview</h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time aggregation across voice intake, AI routing, and municipal department status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/voice-demo" className="btn-secondary text-xs py-1.5">
            <PhoneCall className="h-3.5 w-3.5 text-cyan-400" />
            Simulate Call
          </Link>
          <Link href="/dashboard/complaints" className="btn-primary text-xs py-1.5">
            Manage Complaints
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {overview.isDemoData && <DemoNoticeBanner message={overview.dataModeLabel} />}

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="surface-card p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{k.label}</span>
                <Icon className={`h-4 w-4 ${k.accent}`} />
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-3xl font-bold tracking-tight text-white tabular-nums">
                  {k.value}
                </span>
                {k.label === 'Resolved' && (
                  <span className="text-xs font-mono text-emerald-400">{overview.resolutionRate}%</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Trend Area Chart */}
        <div className="surface-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Complaint Trends (Last 14 Days)</h2>
              <p className="text-xs text-slate-500">Grouped by creation date from stored records</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trends}>
                <defs>
                  <linearGradient id="gradRep" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradRes" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  tickFormatter={(d) => String(d).slice(5)}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b142c',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="reported" name="Reported" stroke="#38bdf8" strokeWidth={2} fill="url(#gradRep)" />
                <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#10b981" strokeWidth={2} fill="url(#gradRes)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Distribution Pie */}
        <div className="surface-card p-5">
          <h2 className="text-sm font-semibold text-white">Category Distribution</h2>
          <p className="text-xs text-slate-500 mb-3">Share of active &amp; historical tickets</p>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categories}
                  dataKey="count"
                  nameKey="label"
                  innerRadius={44}
                  outerRadius={70}
                  paddingAngle={3}
                >
                  {categories.map((entry) => (
                    <Cell key={entry.category} fill={entry.color} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b142c',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5">
            {categories.slice(0, 5).map((cat) => (
              <div key={cat.category} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-300 truncate">
                  <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                  {cat.label}
                </span>
                <span className="font-mono text-slate-400">
                  {cat.count} ({cat.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Complaints + Hotspots */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="surface-card lg:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07]">
            <h2 className="text-sm font-semibold text-white">Recent Complaints</h2>
            <Link href="/dashboard/complaints" className="text-xs text-cyan-400 hover:text-cyan-300">
              View all →
            </Link>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {overview.recentComplaints.map((c) => (
              <Link
                key={c.id}
                href={`/dashboard/complaints/${c.id}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3.5 hover:bg-white/[0.03] transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[11px] text-cyan-400">{c.ticketId}</span>
                    <PriorityBadge priority={c.priority} />
                    {c.isDemo && (
                      <span className="text-[10px] font-mono text-slate-500 border border-white/[0.08] rounded px-1.5 py-0.5">
                        DEMO
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-medium text-white truncate mt-1">{c.title}</div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">{c.locationText}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusBadge status={c.status} />
                  <span className="text-[11px] text-slate-500 w-16 text-right">
                    {formatRelativeDate(c.createdAt)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">Geographic Hotspots</h2>
            <Link href="/dashboard/map" className="text-xs text-cyan-400 hover:text-cyan-300">
              Open map →
            </Link>
          </div>
          <div className="space-y-3">
            {hotspots.map((h, i) => (
              <div
                key={`${h.areaLabel}-${i}`}
                className="rounded-lg border border-white/[0.07] bg-navy-950/60 p-3 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-white truncate">
                    <MapPin className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                    <span className="truncate">{h.areaLabel}</span>
                  </div>
                  <div className="mt-1.5">
                    <CategoryBadge category={h.category} />
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold font-mono text-white">{h.count}</div>
                  <div className="text-[10px] text-slate-500">
                    {h.urgentCount > 0 ? `${h.urgentCount} urgent` : 'normal'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
