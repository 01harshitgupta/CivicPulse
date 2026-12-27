'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CATEGORY_META,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  STATUS_META,
  type AiAnalysisResult,
  type Complaint,
  type ComplaintCategory,
  type ComplaintPriority,
  type DepartmentWithStats,
  type PaginatedResult,
} from '@civicpulse/shared';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { CategoryBadge, PriorityBadge, StatusBadge } from '@/components/ui/Badges';
import { apiRequest } from '@/lib/api';
import { formatRelativeDate } from '@/lib/utils';

export default function ComplaintsPage() {
  const [data, setData] = useState<PaginatedResult<Complaint> | null>(null);
  const [departments, setDepartments] = useState<DepartmentWithStats[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'priority' | 'status' | 'ticketId'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  // Create form state
  const [desc, setDesc] = useState('');
  const [locationText, setLocationText] = useState('');
  const [landmark, setLandmark] = useState('');
  const [formCategory, setFormCategory] = useState<ComplaintCategory | ''>('');
  const [formPriority, setFormPriority] = useState<ComplaintPriority | ''>('');
  const [citizenName, setCitizenName] = useState('');
  const [citizenPhone, setCitizenPhone] = useState('');
  const [aiPreview, setAiPreview] = useState<AiAnalysisResult | null>(null);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (category) params.set('category', category);
      if (status) params.set('status', status);
      if (priority) params.set('priority', priority);
      if (departmentId) params.set('departmentId', departmentId);
      params.set('sortBy', sortBy);
      params.set('sortOrder', sortOrder);
      params.set('page', String(page));
      params.set('pageSize', '12');

      const res = await apiRequest<PaginatedResult<Complaint>>(`/api/complaints?${params.toString()}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [search, category, status, priority, departmentId, sortBy, sortOrder, page]);

  useEffect(() => {
    apiRequest<{ data: DepartmentWithStats[] }>('/api/departments').then((r) => setDepartments(r.data));
  }, []);

  useEffect(() => {
    const timer = setTimeout(fetchComplaints, 200);
    return () => clearTimeout(timer);
  }, [fetchComplaints]);

  const runAiPreview = async () => {
    if (desc.trim().length < 5) return;
    const res = await apiRequest<AiAnalysisResult>('/api/ai/analyze', {
      method: 'POST',
      body: JSON.stringify({ text: desc, locationText: locationText || undefined }),
    });
    setAiPreview(res);
    if (!formCategory) setFormCategory(res.category);
    if (!formPriority) setFormPriority(res.priority);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setCreating(true);
    try {
      await apiRequest('/api/complaints', {
        method: 'POST',
        body: JSON.stringify({
          description: desc,
          locationText,
          landmark: landmark || null,
          category: formCategory || undefined,
          priority: formPriority || undefined,
          citizenName: citizenName || undefined,
          citizenPhone: citizenPhone || undefined,
          source: 'web_admin',
        }),
      });
      setModalOpen(false);
      setDesc('');
      setLocationText('');
      setLandmark('');
      setFormCategory('');
      setFormPriority('');
      setCitizenName('');
      setCitizenPhone('');
      setAiPreview(null);
      setPage(1);
      fetchComplaints();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create complaint');
    } finally {
      setCreating(false);
    }
  };

  const deptNameMap = new Map(departments.map((d) => [d.id, d.name]));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Complaint Management</h1>
          <p className="text-sm text-slate-400 mt-1">
            Search, filter, sort, triage, and route civic reports with complete auditability.
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="btn-primary text-xs py-2">
          <Plus className="h-4 w-4" />
          New Complaint
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="surface-card p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search ticket ID, description, location…"
            className="input-field pl-9 py-2 text-xs"
          />
        </div>
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="input-field py-2 text-xs"
        >
          <option value="">All Categories</option>
          {COMPLAINT_CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_META[c].label}</option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="input-field py-2 text-xs"
        >
          <option value="">All Statuses</option>
          {COMPLAINT_STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_META[s].label}</option>
          ))}
        </select>
        <select
          value={priority}
          onChange={(e) => {
            setPriority(e.target.value);
            setPage(1);
          }}
          className="input-field py-2 text-xs"
        >
          <option value="">All Priorities</option>
          {COMPLAINT_PRIORITIES.map((p) => (
            <option key={p} value={p}>{p.toUpperCase()}</option>
          ))}
        </select>
        <select
          value={departmentId}
          onChange={(e) => {
            setDepartmentId(e.target.value);
            setPage(1);
          }}
          className="input-field py-2 text-xs"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] bg-navy-950/60 text-slate-400 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 hover:text-white"
                    onClick={() => {
                      setSortBy('ticketId');
                      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
                    }}
                  >
                    Ticket <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">Issue &amp; Location</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 hover:text-white"
                    onClick={() => {
                      setSortBy('priority');
                      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
                    }}
                  >
                    Priority <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">Department</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 hover:text-white"
                    onClick={() => {
                      setSortBy('createdAt');
                      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
                    }}
                  >
                    Created <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i}>
                    <td colSpan={7} className="px-4 py-4">
                      <div className="h-4 bg-white/[0.04] rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : !data || data.data.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    No complaints match your current filters.
                  </td>
                </tr>
              ) : (
                data.data.map((c) => (
                  <tr key={c.id} className="hover:bg-white/[0.025] transition">
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <Link
                        href={`/dashboard/complaints/${c.id}`}
                        className="font-mono text-cyan-400 hover:text-cyan-300 font-medium"
                      >
                        {c.ticketId}
                      </Link>
                      <div className="text-[10px] text-slate-500 mt-0.5 uppercase">
                        {c.source.replace('_', ' ')}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 max-w-xs">
                      <Link
                        href={`/dashboard/complaints/${c.id}`}
                        className="font-medium text-white hover:text-cyan-200 line-clamp-1"
                      >
                        {c.title}
                      </Link>
                      <div className="text-slate-500 truncate mt-0.5">{c.locationText}</div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <CategoryBadge category={c.category} />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <PriorityBadge priority={c.priority} />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-slate-300">
                      {(c.departmentId && deptNameMap.get(c.departmentId)) || (
                        <span className="text-slate-500 italic">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-slate-400">
                      {formatRelativeDate(c.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && (
          <div className="flex items-center justify-between border-t border-white/[0.07] px-4 py-3 text-xs text-slate-400">
            <span>
              Showing {data.data.length} of {data.total} complaint(s) · Page {data.page} of {data.totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-secondary py-1 px-2.5 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary py-1 px-2.5 text-xs"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create Complaint Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-bold text-white">Log Civic Complaint</h2>
                <p className="text-xs text-slate-400">AI automatically classifies, checks duplicates, and recommends a department.</p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-300">Description *</label>
                  <button
                    type="button"
                    onClick={runAiPreview}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-400 hover:text-cyan-300"
                  >
                    <Sparkles className="h-3 w-3" /> Analyze with AI
                  </button>
                </div>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="Describe the civic issue clearly..."
                  className="input-field"
                />
              </div>

              {aiPreview && (
                <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-3 text-xs space-y-1">
                  <div className="font-semibold text-cyan-200 flex items-center justify-between">
                    <span>AI Suggestion ({aiPreview.providerUsed})</span>
                    <span className="font-mono">{Math.round(aiPreview.categoryConfidence * 100)}% conf</span>
                  </div>
                  <div className="text-slate-300">
                    Category: <strong>{CATEGORY_META[aiPreview.category].label}</strong> · Priority:{' '}
                    <strong>{aiPreview.priority.toUpperCase()}</strong> · Dept:{' '}
                    <strong>{aiPreview.recommendedDepartmentName || 'Unassigned'}</strong>
                  </div>
                  {aiPreview.possibleDuplicates.length > 0 && (
                    <div className="text-amber-300">
                      Possible duplicate detected: {aiPreview.possibleDuplicates[0].ticketId} ({aiPreview.possibleDuplicates[0].reason})
                    </div>
                  )}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Location *</label>
                  <input
                    required
                    value={locationText}
                    onChange={(e) => setLocationText(e.target.value)}
                    placeholder="Street, area, ward..."
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Nearby Landmark</label>
                  <input
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="Metro gate, hospital..."
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Category (auto if blank)</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ComplaintCategory | '')}
                    className="input-field"
                  >
                    <option value="">Auto-detect via AI</option>
                    {COMPLAINT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{CATEGORY_META[c].label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Priority (auto if blank)</label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as ComplaintPriority | '')}
                    className="input-field"
                  >
                    <option value="">Auto-score via rules</option>
                    {COMPLAINT_PRIORITIES.map((p) => (
                      <option key={p} value={p}>{p.toUpperCase()}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Citizen Name (optional)</label>
                  <input
                    value={citizenName}
                    onChange={(e) => setCitizenName(e.target.value)}
                    placeholder="Optional"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Phone (masked &amp; hashed)</label>
                  <input
                    value={citizenPhone}
                    onChange={(e) => setCitizenPhone(e.target.value)}
                    placeholder="+91 98..."
                    className="input-field"
                  />
                </div>
              </div>

              {formError && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="btn-primary">
                  {creating ? 'Submitting…' : 'Create Complaint'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
