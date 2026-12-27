'use client';

import React, { useEffect, useState } from 'react';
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
import type {
  AnalyticsOverview,
  CategoryStat,
  DepartmentWithStats,
  TrendPoint,
} from '@civicpulse/shared';
import { DemoNoticeBanner } from '@/components/ui/Badges';
import { apiRequest } from '@/lib/api';

export default function AnalyticsPage() {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [categories, setCategories] = useState<CategoryStat[]>([]);
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [departments, setDepartments] = useState<DepartmentWithStats[]>([]);

  useEffect(() => {
    Promise.all([
      apiRequest<AnalyticsOverview>('/api/analytics/overview'),
      apiRequest<{ data: CategoryStat[] }>('/api/analytics/categories'),
      apiRequest<{ data: TrendPoint[] }>('/api/analytics/trends?days=14'),
      apiRequest<{ data: DepartmentWithStats[] }>('/api/departments'),
    ]).then(([ov, cat, tr, dept]) => {
      setOverview(ov);
      setCategories(cat.data);
      setTrends(tr.data);
      setDepartments(dept.data);
    });
  }, []);

  const deptChart = departments.map((d) => ({
    name: d.name.replace(' & ', '/').slice(0, 16),
    open: d.openCount,
    resolved: d.resolvedCount,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Analytics &amp; Performance</h1>
        <p className="text-sm text-slate-400 mt-1">
          Transparent metrics calculated directly from stored complaint, department, and call session records.
        </p>
      </div>

      {overview?.isDemoData && <DemoNoticeBanner message={overview.dataModeLabel} />}

      {overview && (
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="surface-card p-4">
            <div className="text-xs text-slate-400">Resolution Rate</div>
            <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">{overview.resolutionRate}%</div>
          </div>
          <div className="surface-card p-4">
            <div className="text-xs text-slate-400">Voice Call Sessions</div>
            <div className="text-2xl font-bold font-mono text-cyan-400 mt-1">{overview.totalCalls}</div>
          </div>
          <div className="surface-card p-4">
            <div className="text-xs text-slate-400">Active Departments</div>
            <div className="text-2xl font-bold font-mono text-blue-400 mt-1">{overview.activeDepartments}</div>
          </div>
          <div className="surface-card p-4">
            <div className="text-xs text-slate-400">Emergency Flagged</div>
            <div className="text-2xl font-bold font-mono text-rose-400 mt-1">{overview.emergencyFlagged}</div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="surface-card p-5">
          <h2 className="text-sm font-semibold text-white mb-4">Complaints by Category</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categories} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} />
                <YAxis type="category" dataKey="label" width={135} tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b142c',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                  {categories.map((entry) => (
                    <Cell key={entry.category} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5">
          <h2 className="text-sm font-semibold text-white mb-4">Department Workload (Open vs Resolved)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptChart}>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b142c',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="open" name="Open" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="surface-card p-5">
        <h2 className="text-sm font-semibold text-white mb-4">14-Day Status Intake Trajectory</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trends}>
              <CartesianGrid stroke="rgba(148,163,184,0.08)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={(d) => String(d).slice(5)} tick={{ fill: '#64748b', fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0b142c',
                  borderColor: 'rgba(255,255,255,0.12)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="reported" name="Reported" stroke="#38bdf8" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="inProgress" name="Assigned/In Progress" stroke="#f59e0b" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#10b981" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
