'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ALLOWED_STATUS_TRANSITIONS,
  STATUS_META,
  type ComplaintDetail,
  type ComplaintStatus,
  type DepartmentWithStats,
} from '@civicpulse/shared';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  ExternalLink,
  History,
  Link2,
  MapPin,
  PhoneCall,
  RotateCcw,
  Shield,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { CategoryBadge, PriorityBadge, StatusBadge } from '@/components/ui/Badges';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDateTime } from '@/lib/utils';

interface OfficerOption {
  id: string;
  fullName: string;
  role: string;
}

export default function ComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [detail, setDetail] = useState<ComplaintDetail | null>(null);
  const [departments, setDepartments] = useState<DepartmentWithStats[]>([]);
  const [officers, setOfficers] = useState<OfficerOption[]>([]);

  const [departmentId, setDepartmentId] = useState<string>('');
  const [assignedOfficerId, setAssignedOfficerId] = useState<string>('');
  const [assignReason, setAssignReason] = useState('');

  const [resolutionNotes, setResolutionNotes] = useState('');
  const [actionReason, setActionReason] = useState('');

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canManage = user?.role === 'super_admin' || user?.role === 'org_admin' || user?.role === 'operator';

  const loadDetail = useCallback(async () => {
    try {
      const [d, depts, officerRes] = await Promise.all([
        apiRequest<ComplaintDetail>(`/api/complaints/${id}`),
        apiRequest<{ data: DepartmentWithStats[] }>('/api/departments'),
        apiRequest<{ data: OfficerOption[] }>('/api/complaints/meta/officers'),
      ]);
      setDetail(d);
      setDepartments(depts.data);
      setOfficers(officerRes.data);
      setDepartmentId(d.departmentId || '');
      setAssignedOfficerId(d.assignedOfficerId || '');
      setResolutionNotes(d.resolutionNotes || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Complaint not found');
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const runAction = async (fn: () => Promise<unknown>, successMsg: string) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await fn();
      setMessage(successMsg);
      setAssignReason('');
      setActionReason('');
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !departmentId) return;
    await runAction(
      () =>
        apiRequest(`/api/complaints/${detail.id}/assign`, {
          method: 'POST',
          body: JSON.stringify({
            departmentId,
            assignedOfficerId: assignedOfficerId || null,
            reason: assignReason.trim() || undefined,
          }),
        }),
      'Assignment updated and logged to assignment history.'
    );
  };

  const handleStatusTransition = async (target: ComplaintStatus) => {
    if (!detail) return;
    await runAction(
      () =>
        apiRequest(`/api/complaints/${detail.id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: target,
            reason: actionReason.trim() || undefined,
          }),
        }),
      `Status changed to ${STATUS_META[target].label}.`
    );
  };

  const handleResolve = async () => {
    if (!detail) return;
    if (resolutionNotes.trim().length < 5) {
      setError('Please enter at least 5 characters of resolution notes before resolving.');
      return;
    }
    await runAction(
      () =>
        apiRequest(`/api/complaints/${detail.id}/resolve`, {
          method: 'POST',
          body: JSON.stringify({
            resolutionNotes: resolutionNotes.trim(),
            reason: actionReason.trim() || undefined,
          }),
        }),
      'Complaint marked Resolved with documented notes.'
    );
  };

  const handleReopen = async () => {
    if (!detail) return;
    if (actionReason.trim().length < 3) {
      setError('Please enter a reason to reopen this complaint.');
      return;
    }
    await runAction(
      () =>
        apiRequest(`/api/complaints/${detail.id}/reopen`, {
          method: 'POST',
          body: JSON.stringify({ reason: actionReason.trim() }),
        }),
      'Complaint reopened and logged to history.'
    );
  };

  const handleReject = async () => {
    if (!detail) return;
    if (actionReason.trim().length < 3) {
      setError('Please enter a reason to reject this complaint.');
      return;
    }
    await runAction(
      () =>
        apiRequest(`/api/complaints/${detail.id}/reject`, {
          method: 'POST',
          body: JSON.stringify({ reason: actionReason.trim() }),
        }),
      'Complaint rejected and logged to history.'
    );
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

  const allowed = ALLOWED_STATUS_TRANSITIONS[detail.status] ?? [];
  const trackingUrl = `/track/${detail.ticketId}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard/complaints" className="btn-ghost text-xs"><ArrowLeft className="h-3.5 w-3.5" /> Back to Complaints</Link>
        <div className="flex items-center gap-2">
          <Link href={trackingUrl} target="_blank" className="btn-secondary text-xs py-1.5 px-3">
            <ExternalLink className="h-3.5 w-3.5" /> Public Tracking View
          </Link>
          {(user?.role === 'org_admin' || user?.role === 'super_admin') && (
            <button type="button" onClick={handleDelete} className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100 transition">
              <Trash2 className="h-3.5 w-3.5" /> Delete Ticket
            </button>
          )}
        </div>
      </div>

      {/* Header card */}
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
          {detail.incidentGroup && (
            <Link href="/dashboard/ai-insights" className="inline-flex items-center gap-1 text-[10px] font-mono bg-amber-50 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-sm hover:bg-amber-100">
              <Link2 className="h-3 w-3" /> Grouped ({detail.incidentGroup.reportCount} reports)
            </Link>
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
            <div className="label-overline text-[10px]">Department &amp; Officer</div>
            <div className="text-ink-900 mt-1 font-medium">{detail.departmentName || 'Unassigned'}</div>
            <div className="text-ink-500 mt-0.5">{detail.assignedOfficerName || 'No officer assigned'}</div>
          </div>
          <div>
            <div className="label-overline text-[10px]">Source &amp; Contact</div>
            <div className="text-ink-900 mt-1 flex items-center gap-1"><PhoneCall className="h-3.5 w-3.5 text-ink-500 shrink-0" />{detail.source.replace('_', ' ')} ({detail.language.toUpperCase()})</div>
            <div className="font-mono text-ink-500 mt-0.5">{detail.citizenContactRef || 'Anonymous'}</div>
          </div>
          <div>
            <div className="label-overline text-[10px]">Lifecycle Timestamps</div>
            <div className="text-ink-700 mt-1 font-mono text-[11px]">Created: {formatDateTime(detail.createdAt)}</div>
            <div className="text-ink-500 mt-0.5 font-mono text-[11px]">Updated: {formatDateTime(detail.updatedAt)}</div>
            {detail.resolvedAt && <div className="text-emerald-700 mt-0.5 font-mono text-[11px]">Resolved: {formatDateTime(detail.resolvedAt)}</div>}
            {detail.closedAt && <div className="text-ink-600 mt-0.5 font-mono text-[11px]">Closed: {formatDateTime(detail.closedAt)}</div>}
          </div>
        </div>
      </div>

      {message && <div className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">{message}</div>}
      {error && <div className="rounded-md border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-900">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Intelligence & Histories */}
        <div className="lg:col-span-7 space-y-5">
          <div className="surface-card p-5 border-l-4 border-l-civic-600">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 label-overline text-civic-700"><Brain className="h-4 w-4" /> AI Intelligence Summary</div>
              <span className="font-mono text-[11px] text-ink-500">{Math.round(detail.aiConfidence * 100)}% confidence</span>
            </div>
            <p className="text-sm text-ink-800 leading-relaxed">{detail.aiSummary}</p>
            <p className="text-xs text-ink-600 mt-2"><strong>Urgency rationale:</strong> {detail.aiUrgencyReason}</p>
          </div>

          {detail.resolutionNotes && (
            <div className="surface-card p-5 border-l-4 border-l-emerald-600">
              <div className="flex items-center gap-2 label-overline text-emerald-700 mb-2"><CheckCircle2 className="h-4 w-4" /> Resolution / Closure Notes</div>
              <p className="text-sm text-ink-800 leading-relaxed">{detail.resolutionNotes}</p>
            </div>
          )}

          {/* Status History */}
          <div className="surface-card p-5">
            <div className="flex items-center gap-2 label-overline mb-4"><History className="h-4 w-4 text-ink-500" /> Status History ({detail.statusHistory.length})</div>
            <div className="space-y-4">
              {detail.statusHistory.map((h) => (
                <div key={h.id} className="flex gap-3 text-xs">
                  <div className="mt-1.5 h-2 w-2 rounded-full bg-civic-600 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {h.fromStatus && (
                        <>
                          <StatusBadge status={h.fromStatus} />
                          <ArrowRight className="h-3 w-3 text-ink-400" />
                        </>
                      )}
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

          {/* Assignment History */}
          <div className="surface-card p-5">
            <div className="flex items-center gap-2 label-overline mb-4"><UserCheck className="h-4 w-4 text-ink-500" /> Assignment History ({detail.assignments.length})</div>
            {detail.assignments.length === 0 ? (
              <p className="text-xs text-ink-500">No assignments recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {detail.assignments.map((a) => (
                  <div key={a.id} className="rounded border border-paper-200 bg-paper-50 p-3 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-medium text-ink-900">
                        {a.previousDepartmentName ? `${a.previousDepartmentName} → ` : ''}
                        <span className="text-civic-700">{a.departmentName || a.departmentId}</span>
                      </div>
                      <span className="font-mono text-[10px] text-ink-500 uppercase">{a.assignedBySource} · {formatDateTime(a.createdAt)}</span>
                    </div>
                    {(a.previousOfficerName || a.assignedOfficerName) && (
                      <div className="text-ink-600">
                        Officer: {a.previousOfficerName || 'Unassigned'} → <strong>{a.assignedOfficerName || 'Unassigned'}</strong>
                      </div>
                    )}
                    {(a.reason || a.notes) && <div className="text-ink-600">{a.reason || a.notes}</div>}
                  </div>
                ))}
              </div>
            )}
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

        {/* Right: Lifecycle Controls */}
        <div className="lg:col-span-5 space-y-5">
          {canManage ? (
            <>
              {/* Assignment Panel */}
              <form onSubmit={handleAssign} className="surface-card p-5 space-y-3.5">
                <div className="flex items-center gap-2 label-overline"><UserCheck className="h-4 w-4 text-civic-600" /> Assign Department &amp; Officer</div>
                <div>
                  <label className="block text-xs font-medium text-ink-700 mb-1">Department</label>
                  <select required value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="input-field">
                    <option value="">Select department…</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-700 mb-1">Assigned Officer (optional)</label>
                  <select value={assignedOfficerId} onChange={(e) => setAssignedOfficerId(e.target.value)} className="input-field">
                    <option value="">Unassigned</option>
                    {officers.map((o) => <option key={o.id} value={o.id}>{o.fullName} ({o.role.replace('_', ' ')})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-700 mb-1">Assignment Reason</label>
                  <input value={assignReason} onChange={(e) => setAssignReason(e.target.value)} placeholder="e.g., Ward 4 field crew dispatched" className="input-field text-xs" />
                </div>
                <button type="submit" disabled={busy || !departmentId} className="btn-primary w-full text-xs">
                  {busy ? 'Saving…' : 'Assign & Record History'}
                </button>
              </form>

              {/* Lifecycle Transitions Panel */}
              <div className="surface-card p-5 space-y-4">
                <div className="label-overline text-civic-700">Lifecycle Workflow Actions</div>
                <p className="text-[11px] text-ink-500">
                  Only valid server-enforced transitions from <strong>{STATUS_META[detail.status].label}</strong> are available. AI cannot resolve or reject tickets.
                </p>

                <div>
                  <label className="block text-xs font-medium text-ink-700 mb-1">Reason / Transition Note</label>
                  <input value={actionReason} onChange={(e) => setActionReason(e.target.value)} placeholder="Required for Reject / Reopen" className="input-field text-xs" />
                </div>

                <div className="flex flex-wrap gap-2">
                  {allowed.includes('under_review') && (
                    <button type="button" disabled={busy} onClick={() => handleStatusTransition('under_review')} className="btn-secondary text-xs py-1.5">
                      Acknowledge
                    </button>
                  )}
                  {allowed.includes('in_progress') && (
                    <button type="button" disabled={busy} onClick={() => handleStatusTransition('in_progress')} className="btn-primary text-xs py-1.5">
                      Mark In Progress
                    </button>
                  )}
                  {allowed.includes('closed') && (
                    <button type="button" disabled={busy} onClick={() => handleStatusTransition('closed')} className="btn-secondary text-xs py-1.5">
                      Close Ticket
                    </button>
                  )}
                  {allowed.includes('reopened') && (
                    <button type="button" disabled={busy} onClick={handleReopen} className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100">
                      <RotateCcw className="h-3.5 w-3.5" /> Reopen
                    </button>
                  )}
                  {allowed.includes('rejected') && (
                    <button type="button" disabled={busy} onClick={handleReject} className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-900 hover:bg-red-100">
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  )}
                </div>

                {allowed.includes('resolved') && (
                  <div className="pt-3 border-t border-paper-200 space-y-2.5">
                    <label className="block text-xs font-medium text-emerald-800">Resolution Notes (human verification required)</label>
                    <textarea
                      rows={3}
                      value={resolutionNotes}
                      onChange={(e) => setResolutionNotes(e.target.value)}
                      placeholder="Describe work completed, date inspected, and verification outcome…"
                      className="input-field text-xs"
                    />
                    <button type="button" disabled={busy} onClick={handleResolve} className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-2 text-xs font-medium transition">
                      <CheckCircle2 className="h-4 w-4" /> Mark as Resolved
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="surface-card p-5 text-xs text-ink-600">
              You have read-only viewer permissions for this ticket.
            </div>
          )}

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
