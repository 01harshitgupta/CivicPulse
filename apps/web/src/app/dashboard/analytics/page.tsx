'use client';

import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AnalyticsOverview, CategoryStat, DepartmentWithStats, TrendPoint } from '@civicpulse/shared';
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
      setOverview(ov); setCategories(cat.data); setTrends(tr.data); setDepartments(dept.data);
    });
  }, []);

  const deptChart = departments.map((d) => ({
    name: d.name.replace(' & ', '/').slice(0, 16),
    open: d.openCount,
    resolved: d.resolvedCount,
  }));

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-paper-300">
        <div className="label-overline text-civic-600">Performance Reporting</div>
        <h1 className="font-serif text-3xl font-medium text-ink-950 mt-1">Analytics</h1>
        <p className="text-sm text-ink-600 mt-1">Calculated directly from stored complaints, departments, and voice sessions.</p>
      </div>

      {overview?.isDemoData && <DemoNoticeBanner message={overview.dataModeLabel} />}

      {overview && (
        <div className="grid gap-px bg-paper-300 border border-paper-300 rounded-lg overflow-hidden sm:grid-cols-4">
          {[
            { label: 'Resolution Rate', value: `${overview.resolutionRate}%`, tone: 'text-emerald-700' },
            { label: 'Voice Sessions', value: overview.totalCalls, tone: 'text-civic-700' },
            { label: 'Active Departments', value: overview.activeDepartments, tone: 'text-ink-950' },
            { label: 'Emergency Flagged', value: overview.emergencyFlagged, tone: 'text-red-700' },
          ].map((s) => (
            <div key={s.label} className="bg-white p-5">
              <div className="text-xs text-ink-500">{s.label}</div>
              <div className={`text-2xl font-semibold font-mono mt-1 ${s.tone}`}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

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
          <h2 className="text-sm font-semibold text-ink-950 mb-4">Department Workload</h2>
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
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="surface-card p-5">
        <h2 className="text-sm font-semibold text-ink-950 mb-4">14-Day Status Trajectory</h2>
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
              <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#047857" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
