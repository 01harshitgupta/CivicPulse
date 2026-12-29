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
import { ArrowUpDown, ChevronLeft, ChevronRight, Link2, Plus, Search, Sparkles, X } from 'lucide-react';
import { CategoryBadge, PriorityBadge, StatusBadge } from '@/components/ui/Badges';
import { apiRequest } from '@/lib/api';
import { formatRelativeDate } from '@/lib/utils';

interface OfficerOption {
  id: string;
  fullName: string;
  role: string;
}

export default function ComplaintsPage() {
  const [data, setData] = useState<PaginatedResult<Complaint> | null>(null);
  const [departments, setDepartments] = useState<DepartmentWithStats[]>([]);
  const [officers, setOfficers] = useState<OfficerOption[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [assignedOfficerId, setAssignedOfficerId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'updatedAt' | 'priority' | 'status' | 'ticketId'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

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
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (category) params.set('category', category);
      if (status) params.set('status', status);
      if (priority) params.set('priority', priority);
      if (departmentId) params.set('departmentId', departmentId);
      if (assignedOfficerId) params.set('assignedOfficerId', assignedOfficerId);
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      params.set('sortBy', sortBy);
      params.set('sortOrder', sortOrder);
      params.set('page', String(page));
      params.set('pageSize', '12');

      const res = await apiRequest<PaginatedResult<Complaint>>(`/api/complaints?${params.toString()}`);
      setData(res);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load complaints.');
    } finally {
      setLoading(false);
    }
  }, [search, category, status, priority, departmentId, assignedOfficerId, fromDate, toDate, sortBy, sortOrder, page]);

  useEffect(() => {
    Promise.all([
      apiRequest<{ data: DepartmentWithStats[] }>('/api/departments'),
      apiRequest<{ data: OfficerOption[] }>('/api/complaints/meta/officers'),
    ])
      .then(([deptsRes, officersRes]) => {
        setDepartments(deptsRes.data);
        setOfficers(officersRes.data);
      })
      .catch(() => {
        // Non-fatal metadata load
      });
  }, []);

  useEffect(() => {
    const timer = setTimeout(fetchComplaints, 180);
    return () => clearTimeout(timer);
  }, [fetchComplaints]);

  const toggleSort = (field: 'createdAt' | 'updatedAt' | 'priority' | 'status' | 'ticketId') => {
    if (sortBy === field) {
      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('');
    setStatus('');
    setPriority('');
    setDepartmentId('');
    setAssignedOfficerId('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const hasFilters = Boolean(search || category || status || priority || departmentId || assignedOfficerId || fromDate || toDate);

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
  const officerNameMap = new Map(officers.map((o) => [o.id, o.fullName]));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-paper-300">
        <div>
          <div className="label-overline text-civic-600">Case Registry</div>
          <h1 className="font-serif text-3xl font-medium text-ink-950 mt-1">Complaints</h1>
          <p className="text-sm text-ink-600 mt-1">Search, filter, assign officers, track lifecycle transitions, and audit every civic ticket.</p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="btn-primary text-xs py-2">
          <Plus className="h-4 w-4" />
          New Complaint
        </button>
      </div>

      <div className="surface-card p-3.5 space-y-2.5">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="h-4 w-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search ticket ID, description, location…"
              className="input-field pl-9 py-1.5 text-xs"
            />
          </div>
          <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className="input-field py-1.5 text-xs">
            <option value="">All Categories</option>
            {COMPLAINT_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_META[c].label}</option>)}
          </select>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input-field py-1.5 text-xs">
            <option value="">All Statuses</option>
            {COMPLAINT_STATUSES.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
          </select>
          <select value={priority} onChange={(e) => { setPriority(e.target.value); setPage(1); }} className="input-field py-1.5 text-xs">
            <option value="">All Urgencies</option>
            {COMPLAINT_PRIORITIES.map((p) => <option key={p} value={p}>{p.toUpperCase()}</option>)}
          </select>
          <select value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setPage(1); }} className="input-field py-1.5 text-xs">
            <option value="">All Departments</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-paper-200">
          <select value={assignedOfficerId} onChange={(e) => { setAssignedOfficerId(e.target.value); setPage(1); }} className="input-field py-1 text-xs w-auto min-w-[160px]">
            <option value="">All Officers</option>
            {officers.map((o) => <option key={o.id} value={o.id}>{o.fullName}</option>)}
          </select>
          <div className="flex items-center gap-1.5 text-[11px] text-ink-500 font-mono">
            <span>From</span>
            <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} className="input-field py-1 px-2 text-xs w-auto" />
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-ink-500 font-mono">
            <span>To</span>
            <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} className="input-field py-1 px-2 text-xs w-auto" />
          </div>
          {hasFilters && (
            <button type="button" onClick={resetFilters} className="btn-ghost text-xs py-1 px-2 ml-auto text-civic-700">
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {loadError && (
        <div className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">{loadError}</div>
      )}

      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-paper-300 bg-paper-50 text-ink-500 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-3.5 py-3 font-semibold">
                  <button type="button" className="inline-flex items-center gap-1 hover:text-ink-950" onClick={() => toggleSort('ticketId')}>
                    Ticket <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3.5 py-3 font-semibold">Issue &amp; Location</th>
                <th className="px-3.5 py-3 font-semibold">Category</th>
                <th className="px-3.5 py-3 font-semibold">
                  <button type="button" className="inline-flex items-center gap-1 hover:text-ink-950" onClick={() => toggleSort('priority')}>
                    Urgency <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3.5 py-3 font-semibold">Department</th>
                <th className="px-3.5 py-3 font-semibold">Officer</th>
                <th className="px-3.5 py-3 font-semibold">
                  <button type="button" className="inline-flex items-center gap-1 hover:text-ink-950" onClick={() => toggleSort('status')}>
                    Status <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3.5 py-3 font-semibold">
                  <button type="button" className="inline-flex items-center gap-1 hover:text-ink-950" onClick={() => toggleSort('createdAt')}>
                    Created <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3.5 py-3 font-semibold">
                  <button type="button" className="inline-flex items-center gap-1 hover:text-ink-950" onClick={() => toggleSort('updatedAt')}>
                    Updated <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-200">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i}><td colSpan={9} className="px-4 py-4"><div className="h-4 bg-paper-200 rounded animate-pulse" /></td></tr>
                ))
              ) : !data || data.data.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-12 text-center text-ink-500">No complaints match your filters.</td></tr>
              ) : (
                data.data.map((c) => (
                  <tr key={c.id} className="hover:bg-paper-50 transition">
                    <td className="px-3.5 py-3.5 whitespace-nowrap">
                      <Link href={`/dashboard/complaints/${c.id}`} className="font-mono text-civic-700 hover:underline font-medium">
                        {c.ticketId}
                      </Link>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] font-mono text-ink-400 uppercase">{c.source.replace('_', ' ')}</span>
                        {c.incidentGroupId && (
                          <span title="Grouped in incident" className="inline-flex items-center text-[9px] font-mono text-amber-800 bg-amber-50 border border-amber-200 rounded px-1">
                            <Link2 className="h-2.5 w-2.5 mr-0.5" /> GRP
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3.5 py-3.5 max-w-[240px]">
                      <Link href={`/dashboard/complaints/${c.id}`} className="font-medium text-ink-950 hover:text-civic-700 line-clamp-1">
                        {c.title}
                      </Link>
                      <div className="text-ink-500 truncate mt-0.5">{c.locationText}</div>
                    </td>
                    <td className="px-3.5 py-3.5 whitespace-nowrap"><CategoryBadge category={c.category} /></td>
                    <td className="px-3.5 py-3.5 whitespace-nowrap"><PriorityBadge priority={c.priority} /></td>
                    <td className="px-3.5 py-3.5 whitespace-nowrap text-ink-700">
                      {(c.departmentId && deptNameMap.get(c.departmentId)) || <span className="text-ink-400 italic">Unassigned</span>}
                    </td>
                    <td className="px-3.5 py-3.5 whitespace-nowrap text-ink-700">
                      {(c.assignedOfficerId && officerNameMap.get(c.assignedOfficerId)) || <span className="text-ink-400 italic">—</span>}
                    </td>
                    <td className="px-3.5 py-3.5 whitespace-nowrap"><StatusBadge status={c.status} /></td>
                    <td className="px-3.5 py-3.5 whitespace-nowrap font-mono text-[11px] text-ink-500">{formatRelativeDate(c.createdAt)}</td>
                    <td className="px-3.5 py-3.5 whitespace-nowrap font-mono text-[11px] text-ink-500">{formatRelativeDate(c.updatedAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {data && (
          <div className="flex items-center justify-between border-t border-paper-300 bg-paper-50 px-4 py-3 text-xs text-ink-600">
            <span className="font-mono text-[11px]">
              {data.data.length} / {data.total} tickets · Page {data.page} of {data.totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="btn-secondary py-1 px-2.5 text-xs">
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button type="button" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)} className="btn-secondary py-1 px-2.5 text-xs">
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-ink-950/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-paper-200">
              <div>
                <h2 className="font-serif text-xl font-medium text-ink-950">Log Civic Complaint</h2>
                <p className="text-xs text-ink-500">AI classifies, checks duplicates, and suggests a department.</p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="text-ink-400 hover:text-ink-900">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-ink-700">Description *</label>
                  <button type="button" onClick={runAiPreview} className="inline-flex items-center gap-1 text-[11px] font-medium text-civic-600 hover:underline">
                    <Sparkles className="h-3 w-3" /> Analyze with AI
                  </button>
                </div>
                <textarea required minLength={5} rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Describe the civic issue clearly…" className="input-field" />
              </div>

              {aiPreview && (
                <div className="rounded-md border border-civic-200 bg-civic-50 p-3 text-xs space-y-1 text-civic-800">
                  <div className="font-semibold flex items-center justify-between">
                    <span>AI Suggestion ({aiPreview.providerUsed})</span>
                    <span className="font-mono">{Math.round(aiPreview.categoryConfidence * 100)}% conf</span>
                  </div>
                  <div>
                    Category: <strong>{CATEGORY_META[aiPreview.category].label}</strong> · Priority:{' '}
                    <strong>{aiPreview.priority.toUpperCase()}</strong> · Dept:{' '}
                    <strong>{aiPreview.recommendedDepartmentName || 'Unassigned'}</strong>
                  </div>
                  {aiPreview.possibleDuplicates.length > 0 && (
                    <div className="text-amber-800">
                      Possible duplicate: {aiPreview.possibleDuplicates[0].ticketId} ({aiPreview.possibleDuplicates[0].reason})
                    </div>
                  )}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-ink-700 mb-1">Location *</label>
                  <input required value={locationText} onChange={(e) => setLocationText(e.target.value)} placeholder="Street, area, ward…" className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-700 mb-1">Nearby Landmark</label>
                  <input value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Metro gate, hospital…" className="input-field" />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-ink-700 mb-1">Category (auto if blank)</label>
                  <select value={formCategory} onChange={(e) => setFormCategory(e.target.value as ComplaintCategory | '')} className="input-field">
                    <option value="">Auto-detect via AI</option>
                    {COMPLAINT_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_META[c].label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-700 mb-1">Priority (auto if blank)</label>
                  <select value={formPriority} onChange={(e) => setFormPriority(e.target.value as ComplaintPriority | '')} className="input-field">
                    <option value="">Auto-score via rules</option>
                    {COMPLAINT_PRIORITIES.map((p) => <option key={p} value={p}>{p.toUpperCase()}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-ink-700 mb-1">Citizen Name (optional)</label>
                  <input value={citizenName} onChange={(e) => setCitizenName(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-700 mb-1">Phone (hashed &amp; masked)</label>
                  <input value={citizenPhone} onChange={(e) => setCitizenPhone(e.target.value)} placeholder="+91 98..." className="input-field" />
                </div>
              </div>

              {formError && (
                <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900">{formError}</div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-paper-200">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={creating} className="btn-primary">{creating ? 'Submitting…' : 'Create Complaint'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
