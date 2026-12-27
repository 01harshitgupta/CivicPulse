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
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="surface-card h-24 animate-pulse bg-paper-200/70" />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="surface-card lg:col-span-2 h-80 animate-pulse bg-paper-200/70" />
          <div className="surface-card h-80 animate-pulse bg-paper-200/70" />
        </div>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="rounded-md border border-red-300 bg-red-50 p-5 text-sm text-red-900">
        {error || 'Unable to load dashboard analytics.'}
      </div>
    );
  }

  const kpis = [
    { label: 'Total Complaints', value: overview.totalComplaints, icon: Inbox, color: 'text-ink-600' },
    { label: 'Pending Review', value: overview.pendingComplaints, icon: Clock, color: 'text-sky-700' },
    { label: 'In Progress', value: overview.inProgressComplaints, icon: Flame, color: 'text-amber-700' },
    { label: 'Resolved', value: overview.resolvedComplaints, icon: CheckCircle2, color: 'text-emerald-700' },
    { label: 'Urgent (High/Crit)', value: overview.urgentComplaints, icon: AlertTriangle, color: 'text-red-700' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-paper-300">
        <div>
          <div className="label-overline text-civic-600">Operations Overview</div>
          <h1 className="font-serif text-3xl font-medium text-ink-950 mt-1">Dispatch Summary</h1>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/voice-demo" className="btn-secondary text-xs py-1.5">
            <PhoneCall className="h-3.5 w-3.5 text-civic-600" />
            Simulate Call
          </Link>
          <Link href="/dashboard/complaints" className="btn-primary text-xs py-1.5">
            Complaint Queue
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {overview.isDemoData && <DemoNoticeBanner message={overview.dataModeLabel} />}

      {/* KPI Strip */}
      <div className="grid gap-px bg-paper-300 border border-paper-300 rounded-lg overflow-hidden sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink-500">{k.label}</span>
                <Icon className={`h-4 w-4 ${k.color}`} />
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-3xl font-semibold tracking-tight text-ink-950 tabular-nums font-mono">
                  {k.value}
                </span>
                {k.label === 'Resolved' && (
                  <span className="text-xs font-mono text-emerald-700 font-medium">
                    {overview.resolutionRate}%
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="surface-card p-5 lg:col-span-2">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-ink-950">Complaint Volume (Last 14 Days)</h2>
            <p className="text-xs text-ink-500">Aggregated directly from stored complaint timestamps</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trends}>
                <defs>
                  <linearGradient id="gradCivic" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1b4d89" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#1b4d89" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradResolved" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#047857" stopOpacity={0.16} />
                    <stop offset="95%" stopColor="#047857" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e5e3db" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#6e7888', fontSize: 11 }}
                  tickFormatter={(d) => String(d).slice(5)}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#6e7888', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#dddad0',
                    borderRadius: 6,
                    fontSize: 12,
                    color: '#0f1419',
                  }}
                />
                <Area type="monotone" dataKey="reported" name="Reported" stroke="#1b4d89" strokeWidth={2} fill="url(#gradCivic)" />
                <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#047857" strokeWidth={2} fill="url(#gradResolved)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5">
          <h2 className="text-sm font-semibold text-ink-950">Category Share</h2>
          <p className="text-xs text-ink-500 mb-3">Distribution across all tickets</p>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categories}
                  dataKey="count"
                  nameKey="label"
                  innerRadius={44}
                  outerRadius={70}
                  paddingAngle={2}
                >
                  {categories.map((entry) => (
                    <Cell key={entry.category} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#dddad0',
                    borderRadius: 6,
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5">
            {categories.slice(0, 5).map((cat) => (
              <div key={cat.category} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-ink-700 truncate">
                  <span className="h-2 w-2 rounded-sm shrink-0" style={{ backgroundColor: cat.color }} />
                  {cat.label}
                </span>
                <span className="font-mono text-ink-500">
                  {cat.count} ({cat.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="surface-card lg:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-paper-300 bg-paper-50">
            <h2 className="text-sm font-semibold text-ink-950">Recent Complaints</h2>
            <Link href="/dashboard/complaints" className="text-xs font-medium text-civic-600 hover:underline">
              View queue →
            </Link>
          </div>
          <div className="divide-y divide-paper-200">
            {overview.recentComplaints.map((c) => (
              <Link
                key={c.id}
                href={`/dashboard/complaints/${c.id}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3.5 hover:bg-paper-50 transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[11px] font-medium text-civic-700">{c.ticketId}</span>
                    <PriorityBadge priority={c.priority} />
                    {c.isDemo && (
                      <span className="text-[9.5px] font-mono text-ink-500 border border-paper-300 bg-paper-100 rounded-sm px-1.5 py-0.5">
                        DEMO
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-medium text-ink-950 truncate mt-1">{c.title}</div>
                  <div className="text-xs text-ink-500 truncate mt-0.5">{c.locationText}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusBadge status={c.status} />
                  <span className="text-[11px] font-mono text-ink-400 w-16 text-right">
                    {formatRelativeDate(c.createdAt)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-ink-950">Hotspot Areas</h2>
            <Link href="/dashboard/map" className="text-xs font-medium text-civic-600 hover:underline">
              Open map →
            </Link>
          </div>
          <div className="space-y-2.5">
            {hotspots.map((h, i) => (
              <div
                key={`${h.areaLabel}-${i}`}
                className="rounded-md border border-paper-200 bg-paper-50 p-3 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-ink-900 truncate">
                    <MapPin className="h-3.5 w-3.5 text-civic-600 shrink-0" />
                    <span className="truncate">{h.areaLabel}</span>
                  </div>
                  <div className="mt-1.5">
                    <CategoryBadge category={h.category} />
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-semibold font-mono text-ink-950">{h.count}</div>
                  <div className="text-[10px] text-ink-500">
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
