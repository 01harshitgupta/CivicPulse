'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CATEGORY_META,
  COMPLAINT_CATEGORIES,
  type AnalyticsOverview,
  type CategoryStat,
  type DepartmentAnalyticsStat,
  type DepartmentWithStats,
  type TrendPoint,
} from '@civicpulse/shared';
import { AlertCircle } from 'lucide-react';
import { DemoNoticeBanner } from '@/components/ui/Badges';
import { apiRequest } from '@/lib/api';

interface BucketStat {
  label: string;
  color: string;
  count: number;
  percentage: number;
}

export default function AnalyticsPage() {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [category, setCategory] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [days, setDays] = useState(14);

  const [departmentsList, setDepartmentsList] = useState<DepartmentWithStats[]>([]);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [categories, setCategories] = useState<CategoryStat[]>([]);
  const [urgencies, setUrgencies] = useState<BucketStat[]>([]);
  const [statuses, setStatuses] = useState<BucketStat[]>([]);
  const [deptStats, setDeptStats] = useState<DepartmentAnalyticsStat[]>([]);
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ data: DepartmentWithStats[] }>('/api/departments')
      .then((res) => setDepartmentsList(res.data))
      .catch(() => {});
  }, []);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);
      if (category) qs.set('category', category);
      if (departmentId) qs.set('departmentId', departmentId);
      qs.set('days', String(days));
      const q = qs.toString();

      const [ov, cat, urg, st, dept, tr] = await Promise.all([
        apiRequest<AnalyticsOverview>(`/api/analytics/overview?${q}`),
        apiRequest<{ data: CategoryStat[] }>(`/api/analytics/categories?${q}`),
        apiRequest<{ data: BucketStat[] }>(`/api/analytics/urgencies?${q}`),
        apiRequest<{ data: BucketStat[] }>(`/api/analytics/statuses?${q}`),
        apiRequest<{ data: DepartmentAnalyticsStat[] }>(`/api/analytics/departments?${q}`),
        apiRequest<{ data: TrendPoint[] }>(`/api/analytics/trends?${q}`),
      ]);
      setOverview(ov);
      setCategories(cat.data);
      setUrgencies(urg.data);
      setStatuses(st.data);
      setDeptStats(dept.data);
      setTrends(tr.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, category, departmentId, days]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const deptChart = deptStats.map((d) => ({
    name: d.name.replace(' & ', '/').slice(0, 16),
    open: d.openCount,
    resolved: d.resolvedCount,
    overdue: d.overdueCount,
  }));

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-paper-300">
        <div className="label-overline text-civic-600">Performance Reporting</div>
        <h1 className="font-serif text-3xl font-medium text-ink-950 mt-1">Analytics</h1>
        <p className="text-sm text-ink-600 mt-1">All metrics are computed live from stored complaints, lifecycle timestamps, and department SLAs.</p>
      </div>

      {overview?.isDemoData && <DemoNoticeBanner message={overview.dataModeLabel} />}

      {/* Filter bar */}
      <div className="surface-card p-3.5 flex flex-wrap items-center gap-3 text-xs">
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field py-1.5 text-xs w-auto min-w-[160px]">
          <option value="">All Categories</option>
          {COMPLAINT_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_META[c].label}</option>)}
        </select>
        <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="input-field py-1.5 text-xs w-auto min-w-[180px]">
          <option value="">All Departments</option>
          {departmentsList.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-ink-500">
          <span>From</span>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="input-field py-1 px-2 text-xs w-auto" />
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-ink-500">
          <span>To</span>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="input-field py-1 px-2 text-xs w-auto" />
        </div>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="input-field py-1.5 text-xs w-auto ml-auto">
          <option value={7}>Last 7 days</option>
          <option value={14}>Last 14 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </div>

      {error && (
        <div className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">{error}</div>
      )}

      {loading && !overview ? (
        <div className="grid gap-4 sm:grid-cols-4">
          {[...Array(8)].map((_, i) => <div key={i} className="surface-card h-24 animate-pulse" />)}
        </div>
      ) : overview && (
        <>
          <div className="grid gap-px bg-paper-300 border border-paper-300 rounded-lg overflow-hidden sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Complaints', value: overview.totalComplaints, tone: 'text-ink-950' },
              { label: 'Open / Active', value: overview.openComplaints, tone: 'text-civic-700' },
              { label: 'Pending Review', value: overview.pendingComplaints, tone: 'text-amber-700' },
              { label: 'Resolved / Closed', value: overview.resolvedComplaints, tone: 'text-emerald-700' },
              { label: 'High & Critical Urgency', value: overview.urgentComplaints, tone: 'text-red-700' },
              { label: 'Resolution Rate', value: `${overview.resolutionRate}%`, tone: 'text-emerald-700' },
              {
                label: 'Avg Resolution Time',
                value: overview.avgResolutionHours !== null ? `${overview.avgResolutionHours}h` : '—',
                tone: 'text-ink-950',
              },
              { label: 'Grouped Duplicates', value: overview.duplicateComplaintCount, tone: 'text-amber-800' },
            ].map((s) => (
              <div key={s.label} className="bg-white p-5">
                <div className="text-xs text-ink-500">{s.label}</div>
                <div className={`text-2xl font-semibold font-mono mt-1 ${s.tone}`}>{s.value}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="surface-card p-5">
              <h2 className="text-sm font-semibold text-ink-950 mb-4">Complaints by Category</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categories} layout="vertical" margin={{ left: 24 }}>
                    <CartesianGrid stroke="#e5e3db" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: '#6e7888', fontSize: 11 }} />
                    <YAxis type="category" dataKey="label" width={135} tick={{ fill: '#242c37', fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#dddad0', borderRadius: 6, fontSize: 12 }} />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                      {categories.map((entry) => <Cell key={entry.category} fill={entry.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-card p-5">
              <h2 className="text-sm font-semibold text-ink-950 mb-4">Department Workload &amp; SLA Overdue</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptChart}>
                    <CartesianGrid stroke="#e5e3db" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#556070', fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fill: '#6e7888', fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#dddad0', borderRadius: 6, fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="open" name="Open" fill="#1b4d89" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="resolved" name="Resolved" fill="#047857" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="overdue" name="Overdue (SLA)" fill="#b91c1c" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="surface-card p-5">
              <h2 className="text-sm font-semibold text-ink-950 mb-4">Complaints by Urgency</h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={urgencies}>
                    <CartesianGrid stroke="#e5e3db" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#556070', fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fill: '#6e7888', fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#dddad0', borderRadius: 6, fontSize: 12 }} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {urgencies.map((u) => <Cell key={u.label} fill={u.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-card p-5">
              <h2 className="text-sm font-semibold text-ink-950 mb-4">Complaints by Lifecycle Status</h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statuses}>
                    <CartesianGrid stroke="#e5e3db" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#556070', fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fill: '#6e7888', fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#dddad0', borderRadius: 6, fontSize: 12 }} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {statuses.map((s) => <Cell key={s.label} fill={s.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="surface-card p-5">
            <h2 className="text-sm font-semibold text-ink-950 mb-4">{days}-Day Status Trajectory</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trends}>
                  <CartesianGrid stroke="#e5e3db" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(d) => String(d).slice(5)} tick={{ fill: '#6e7888', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#6e7888', fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#dddad0', borderRadius: 6, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="reported" name="Reported" stroke="#1b4d89" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="inProgress" name="Assigned/In Progress" stroke="#b45309" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="resolved" name="Resolved/Closed" stroke="#047857" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Department SLA Table */}
          <div className="surface-card overflow-hidden">
            <div className="px-5 py-4 border-b border-paper-300 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-950">Department Performance &amp; SLA Context</h2>
              <span className="text-[11px] font-mono text-ink-500">Workloads vary by category</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-paper-50 border-b border-paper-300 text-[10px] uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Department</th>
                    <th className="px-4 py-3 font-semibold">SLA</th>
                    <th className="px-4 py-3 font-semibold">Assigned</th>
                    <th className="px-4 py-3 font-semibold">Open</th>
                    <th className="px-4 py-3 font-semibold">Resolved</th>
                    <th className="px-4 py-3 font-semibold">Overdue</th>
                    <th className="px-4 py-3 font-semibold">Avg Time</th>
                    <th className="px-4 py-3 font-semibold">Context</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-paper-200">
                  {deptStats.map((d) => (
                    <tr key={d.departmentId}>
                      <td className="px-4 py-3 font-medium text-ink-950">{d.name}</td>
                      <td className="px-4 py-3 font-mono text-ink-600">{d.slaHours}h</td>
                      <td className="px-4 py-3 font-mono">{d.totalAssigned}</td>
                      <td className="px-4 py-3 font-mono text-civic-700">{d.openCount}</td>
                      <td className="px-4 py-3 font-mono text-emerald-700">{d.resolvedCount}</td>
                      <td className="px-4 py-3 font-mono text-red-700">{d.overdueCount}</td>
                      <td className="px-4 py-3 font-mono">{d.avgResolutionHours !== null ? `${d.avgResolutionHours}h` : '—'}</td>
                      <td className="px-4 py-3 text-[11px] text-ink-500">
                        {d.sampleSizeWarning ? (
                          <span className="inline-flex items-center gap-1 text-amber-800">
                            <AlertCircle className="h-3 w-3" /> Low sample (&lt;3 resolved)
                          </span>
                        ) : (
                          `${d.resolutionRate}% resolved`
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
