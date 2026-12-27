'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ALLOWED_STATUS_TRANSITIONS,
  COMPLAINT_PRIORITIES,
  STATUS_META,
  type ComplaintDetail,
  type ComplaintPriority,
  type ComplaintStatus,
  type DepartmentWithStats,
} from '@civicpulse/shared';
import { AlertTriangle, ArrowLeft, Brain, Clock, History, MapPin, PhoneCall, Save, Shield, Trash2 } from 'lucide-react';
import { CategoryBadge, PriorityBadge, StatusBadge } from '@/components/ui/Badges';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDateTime } from '@/lib/utils';

export default function ComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [detail, setDetail] = useState<ComplaintDetail | null>(null);
  const [departments, setDepartments] = useState<DepartmentWithStats[]>([]);
  const [status, setStatus] = useState<ComplaintStatus>('reported');
  const [priority, setPriority] = useState<ComplaintPriority>('medium');
  const [departmentId, setDepartmentId] = useState<string>('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    try {
      const [d, depts] = await Promise.all([
        apiRequest<ComplaintDetail>(`/api/complaints/${id}`),
        apiRequest<{ data: DepartmentWithStats[] }>('/api/departments'),
      ]);
      setDetail(d);
      setDepartments(depts.data);
      setStatus(d.status);
      setPriority(d.priority);
      setDepartmentId(d.departmentId || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Complaint not found');
    }
  }, [id]);

  useEffect(() => { loadDetail(); }, [loadDetail]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/api/complaints/${detail.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, priority, departmentId: departmentId || null, note: note.trim() || undefined }),
      });
      setNote('');
      setMessage('Complaint updated and logged to audit trail.');
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!detail || !confirm(`Delete complaint ${detail.ticketId}?`)) return;
    try {
      await apiRequest(`/api/complaints/${detail.id}`, { method: 'DELETE' });
      router.push('/dashboard/complaints');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  if (!detail) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/complaints" className="btn-ghost text-xs"><ArrowLeft className="h-3.5 w-3.5" /> Back to complaints</Link>
        {error ? (
          <div className="rounded-md border border-red-300 bg-red-50 p-5 text-sm text-red-900">{error}</div>
        ) : (
          <div className="surface-card h-64 animate-pulse" />
        )}
      </div>
    );
  }

  const allowedStatuses: ComplaintStatus[] = [detail.status, ...ALLOWED_STATUS_TRANSITIONS[detail.status]];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard/complaints" className="btn-ghost text-xs"><ArrowLeft className="h-3.5 w-3.5" /> Back to Complaints</Link>
        {(user?.role === 'org_admin' || user?.role === 'super_admin') && (
          <button type="button" onClick={handleDelete} className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100 transition">
            <Trash2 className="h-3.5 w-3.5" /> Delete Ticket
          </button>
        )}
      </div>

      <div className="surface-card p-6">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="font-mono text-sm font-semibold text-civic-700">{detail.ticketId}</span>
          <StatusBadge status={detail.status} />
          <PriorityBadge priority={detail.priority} />
          <CategoryBadge category={detail.category} />
          {detail.isDemo && (
            <span className="text-[10px] font-mono border border-amber-300 bg-amber-50 text-amber-900 px-1.5 py-0.5 rounded-sm">DEMO RECORD</span>
          )}
          {detail.isEmergencyFlagged && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-red-50 text-red-900 border border-red-300 px-2 py-0.5 rounded-sm">
              <AlertTriangle className="h-3 w-3" /> EMERGENCY
            </span>
          )}
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-medium text-ink-950">{detail.title}</h1>
        <p className="mt-3 text-sm text-ink-700 leading-relaxed">{detail.description}</p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs pt-4 border-t border-paper-200">
          <div>
            <div className="label-overline text-[10px]">Location</div>
            <div className="text-ink-900 mt-1 flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-civic-600 shrink-0" />{detail.locationText}</div>
            {detail.landmark && <div className="text-ink-500 mt-0.5">Landmark: {detail.landmark}</div>}
          </div>
          <div>
            <div className="label-overline text-[10px]">Coordinates</div>
            <div className="font-mono text-ink-700 mt-1">
              {detail.latitude !== null && detail.longitude !== null
                ? `${detail.latitude.toFixed(4)}, ${detail.longitude.toFixed(4)}`
                : 'Not geocoded (not fabricated)'}
            </div>
          </div>
          <div>
            <div className="label-overline text-[10px]">Source &amp; Contact</div>
            <div className="text-ink-900 mt-1 flex items-center gap-1"><PhoneCall className="h-3.5 w-3.5 text-ink-500 shrink-0" />{detail.source.replace('_', ' ')} ({detail.language.toUpperCase()})</div>
            <div className="font-mono text-ink-500 mt-0.5">{detail.citizenContactRef || 'Anonymous'}</div>
          </div>
          <div>
            <div className="label-overline text-[10px]">Timestamps</div>
            <div className="text-ink-700 mt-1 font-mono text-[11px]">Created: {formatDateTime(detail.createdAt)}</div>
            <div className="text-ink-500 mt-0.5 font-mono text-[11px]">Updated: {formatDateTime(detail.updatedAt)}</div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-5">
          <div className="surface-card p-5 border-l-4 border-l-civic-600">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 label-overline text-civic-700"><Brain className="h-4 w-4" /> AI Summary</div>
              <span className="font-mono text-[11px] text-ink-500">{Math.round(detail.aiConfidence * 100)}% confidence</span>
            </div>
            <p className="text-sm text-ink-800 leading-relaxed">{detail.aiSummary}</p>
            <p className="text-xs text-ink-600 mt-2"><strong>Urgency rationale:</strong> {detail.aiUrgencyReason}</p>
          </div>

          <div className="surface-card p-5">
            <div className="flex items-center gap-2 label-overline mb-4"><History className="h-4 w-4 text-ink-500" /> Status History</div>
            <div className="space-y-4">
              {detail.statusHistory.map((h) => (
                <div key={h.id} className="flex gap-3 text-xs">
                  <div className="mt-1.5 h-2 w-2 rounded-full bg-civic-600 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={h.toStatus} />
                      <span className="text-ink-600">by {h.changedByLabel}</span>
                      <span className="text-ink-400 font-mono text-[11px]">{formatDateTime(h.createdAt)}</span>
                    </div>
                    {h.note && <p className="text-ink-700 mt-1">{h.note}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {detail.relatedComplaints.length > 0 && (
            <div className="surface-card p-5">
              <h2 className="label-overline text-amber-800 mb-3">Related / Possible Duplicates ({detail.relatedComplaints.length})</h2>
              <div className="space-y-2">
                {detail.relatedComplaints.map((r) => (
                  <Link key={r.id} href={`/dashboard/complaints/${r.id}`} className="flex items-center justify-between gap-2 rounded-md border border-paper-300 bg-paper-50 px-3 py-2.5 hover:border-civic-600 transition text-xs">
                    <div className="min-w-0">
                      <span className="font-mono text-civic-700 mr-2 font-medium">{r.ticketId}</span>
                      <span className="text-ink-900">{r.title}</span>
                    </div>
                    <StatusBadge status={r.status} />
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="surface-card p-5">
            <div className="flex items-center gap-2 label-overline mb-3"><Shield className="h-4 w-4 text-ink-500" /> Audit Trail ({detail.auditLogs.length})</div>
            {detail.auditLogs.length === 0 ? (
              <p className="text-xs text-ink-500">No audit events recorded yet.</p>
            ) : (
              <div className="space-y-2 text-xs font-mono">
                {detail.auditLogs.map((l) => (
                  <div key={l.id} className="rounded border border-paper-200 bg-paper-50 p-2.5">
                    <div className="flex items-center justify-between text-ink-900">
                      <span>{l.action}</span>
                      <span className="text-[10px] text-ink-500">{formatDateTime(l.createdAt)}</span>
                    </div>
                    <div className="text-[11px] text-ink-500 mt-0.5">Actor: {l.actorLabel}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <form onSubmit={handleUpdate} className="surface-card p-5 space-y-4">
            <div className="flex items-center gap-2 label-overline"><Clock className="h-4 w-4 text-civic-600" /> Update Status &amp; Routing</div>
            <div>
              <label className="block text-xs font-medium text-ink-700 mb-1">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as ComplaintStatus)} className="input-field">
                {allowedStatuses.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-700 mb-1">Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value as ComplaintPriority)} className="input-field">
                {COMPLAINT_PRIORITIES.map((p) => <option key={p} value={p}>{p.toUpperCase()}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-700 mb-1">Assigned Department</label>
              <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="input-field">
                <option value="">Unassigned</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-700 mb-1">Update Note</label>
              <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add inspection findings or assignment note…" className="input-field" />
            </div>

            {message && <div className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{message}</div>}
            {error && <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900">{error}</div>}

            <button type="submit" disabled={saving} className="btn-primary w-full"><Save className="h-4 w-4" />{saving ? 'Saving…' : 'Save Changes'}</button>
          </form>

          {detail.callSession && (
            <div className="surface-card p-5 text-xs space-y-2">
              <div className="label-overline">Linked Voice Session</div>
              <div className="font-mono text-civic-700">{detail.callSession.channel} · {detail.callSession.language.toUpperCase()}</div>
              <p className="text-ink-700 leading-relaxed">{detail.callSession.summary || 'Voice session logged.'}</p>
              <div className="text-ink-500 font-mono text-[11px]">Tool calls: {detail.callSession.toolCallsCount} · Duration: {detail.callSession.durationSeconds}s</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
