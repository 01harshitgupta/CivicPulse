'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  type AiAnalysisResult,
  type DuplicateSuggestion,
  type IncidentGroup,
  type IssueCluster,
  type SupportedLanguage,
} from '@civicpulse/shared';
import {
  AlertTriangle,
  Brain,
  Check,
  Layers,
  Link2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CategoryBadge, DemoNoticeBanner, PriorityBadge, StatusBadge } from '@/components/ui/Badges';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDateTime } from '@/lib/utils';

export default function AiInsightsPage() {
  const { user } = useAuth();
  const canManage = user?.role === 'super_admin' || user?.role === 'org_admin' || user?.role === 'operator';

  const [text, setText] = useState(
    'Large pothole near Rajiv Chowk Metro Gate 4 on Connaught Place outer circle causing danger to two-wheelers.'
  );
  const [locationText, setLocationText] = useState('Connaught Place Outer Circle, New Delhi');
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [analysis, setAnalysis] = useState<AiAnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const [clusters, setClusters] = useState<IssueCluster[]>([]);
  const [suggestions, setSuggestions] = useState<DuplicateSuggestion[]>([]);
  const [groups, setGroups] = useState<IncidentGroup[]>([]);
  const [isDemo, setIsDemo] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [clusterRes, incidentRes] = await Promise.all([
        apiRequest<{ clusters: IssueCluster[]; isDemoData: boolean }>('/api/ai/clusters'),
        apiRequest<{ groups: IncidentGroup[]; suggestions: DuplicateSuggestion[] }>('/api/incidents'),
      ]);
      setClusters(clusterRes.clusters);
      setIsDemo(clusterRes.isDemoData);
      setGroups(incidentRes.groups);
      setSuggestions(incidentRes.suggestions);
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Failed to load AI intelligence data.');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const runAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnalyzing(true);
    try {
      const res = await apiRequest<AiAnalysisResult>('/api/ai/analyze', {
        method: 'POST',
        body: JSON.stringify({ text, locationText: locationText || undefined, language }),
      });
      setAnalysis(res);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleScan = async () => {
    setScanning(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      const res = await apiRequest<{ scannedCount: number; suggestionsFound: number }>('/api/incidents/scan', {
        method: 'POST',
      });
      setActionMsg(`Scanned ${res.scannedCount} complaints and identified ${res.suggestionsFound} potential duplicate pair(s).`);
      await loadData();
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Scan failed');
    } finally {
      setScanning(false);
    }
  };

  const handleApprove = async (s: DuplicateSuggestion) => {
    setActionErr(null);
    setActionMsg(null);
    try {
      await apiRequest('/api/incidents/approve', {
        method: 'POST',
        body: JSON.stringify({
          suggestionId: s.id,
          primaryComplaintId: s.primaryComplaintId,
          candidateComplaintId: s.candidateComplaintId,
        }),
      });
      setActionMsg('Duplicate grouping approved. Both original complaints and ticket IDs remain preserved.');
      await loadData();
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Approval failed');
    }
  };

  const handleReject = async (s: DuplicateSuggestion) => {
    setActionErr(null);
    setActionMsg(null);
    try {
      await apiRequest('/api/incidents/reject', {
        method: 'POST',
        body: JSON.stringify({ suggestionId: s.id }),
      });
      setActionMsg('Suggestion dismissed.');
      await loadData();
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Dismiss failed');
    }
  };

  const handleRemoveMember = async (groupId: string, complaintId: string) => {
    setActionErr(null);
    setActionMsg(null);
    try {
      await apiRequest(`/api/incidents/${groupId}/remove-complaint`, {
        method: 'POST',
        body: JSON.stringify({ complaintId }),
      });
      setActionMsg('Complaint removed from incident group without deleting the ticket.');
      await loadData();
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Failed to remove complaint from group');
    }
  };

  const pendingSuggestions = suggestions.filter((s) => s.decision === 'pending');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-paper-300">
        <div>
          <div className="label-overline text-civic-600">Intelligence Pipeline</div>
          <h1 className="font-serif text-3xl font-medium text-ink-950 mt-1">AI Insights &amp; Duplicate Detection</h1>
          <p className="text-sm text-ink-600 mt-1">Multilingual extraction, deterministic-first duplicate matching, and human-approved incident grouping.</p>
        </div>
        {canManage && (
          <button type="button" onClick={handleScan} disabled={scanning} className="btn-primary text-xs py-2">
            <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
            {scanning ? 'Scanning…' : 'Scan for Duplicates'}
          </button>
        )}
      </div>

      {isDemo && <DemoNoticeBanner />}

      <div className="flex items-center gap-2.5 rounded-md border border-civic-200 bg-civic-50 px-3.5 py-2.5 text-xs text-civic-800">
        <ShieldAlert className="h-4 w-4 text-civic-600 shrink-0" />
        <span><strong>Human-in-the-loop rule:</strong> CivicPulse never auto-deletes, auto-merges, or auto-resolves complaints. Administrators approve or dismiss duplicate suggestions while preserving every ticket ID.</span>
      </div>

      {actionMsg && <div className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">{actionMsg}</div>}
      {actionErr && <div className="rounded-md border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-900">{actionErr}</div>}

      {/* Pending Duplicate Suggestions */}
      <div className="surface-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink-950 flex items-center gap-2">
            <Link2 className="h-4 w-4 text-amber-700" />
            Pending Duplicate Suggestions ({pendingSuggestions.length})
          </h2>
          <span className="text-[11px] font-mono text-ink-500">Deterministic multi-factor similarity</span>
        </div>

        {pendingSuggestions.length === 0 ? (
          <p className="text-xs text-ink-500 py-4 text-center">
            No pending suggestions. Click &ldquo;Scan for Duplicates&rdquo; to evaluate stored complaints by category, text, location, coordinates, and time window.
          </p>
        ) : (
          <div className="space-y-3">
            {pendingSuggestions.map((s) => (
              <div key={s.id} className="rounded-md border border-amber-300 bg-amber-50/50 p-4 text-xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-amber-900 bg-amber-100 px-2 py-0.5 rounded">
                      {Math.round(s.similarityScore * 100)}% MATCH
                    </span>
                    {s.distanceMeters !== null && (
                      <span className="font-mono text-ink-600">{s.distanceMeters}m apart</span>
                    )}
                    <span className="text-ink-600">{s.reason}</span>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleApprove(s)}
                        className="inline-flex items-center gap-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 py-1 text-[11px] font-medium"
                      >
                        <Check className="h-3 w-3" /> Approve Group
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReject(s)}
                        className="inline-flex items-center gap-1 rounded border border-paper-400 bg-white hover:bg-paper-100 text-ink-700 px-2.5 py-1 text-[11px] font-medium"
                      >
                        <X className="h-3 w-3" /> Dismiss
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {s.primaryComplaint && (
                    <Link href={`/dashboard/complaints/${s.primaryComplaint.id}`} className="rounded border border-paper-300 bg-white p-2.5 hover:border-civic-600 transition">
                      <div className="font-mono text-civic-700 font-semibold">{s.primaryComplaint.ticketId}</div>
                      <div className="font-medium text-ink-950 truncate mt-0.5">{s.primaryComplaint.title}</div>
                      <div className="text-ink-500 truncate mt-0.5">{s.primaryComplaint.locationText}</div>
                    </Link>
                  )}
                  {s.candidateComplaint && (
                    <Link href={`/dashboard/complaints/${s.candidateComplaint.id}`} className="rounded border border-paper-300 bg-white p-2.5 hover:border-civic-600 transition">
                      <div className="font-mono text-civic-700 font-semibold">{s.candidateComplaint.ticketId}</div>
                      <div className="font-medium text-ink-950 truncate mt-0.5">{s.candidateComplaint.title}</div>
                      <div className="text-ink-500 truncate mt-0.5">{s.candidateComplaint.locationText}</div>
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Approved Incident Groups */}
      <div className="surface-card p-5 space-y-4">
        <h2 className="text-sm font-semibold text-ink-950 flex items-center gap-2">
          <Layers className="h-4 w-4 text-civic-600" />
          Approved Incident Groups ({groups.length})
        </h2>
        {groups.length === 0 ? (
          <p className="text-xs text-ink-500">No incident groups approved yet. Approve a duplicate suggestion above to group related reports under one incident.</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {groups.map((g) => (
              <div key={g.id} className="rounded-md border border-paper-300 bg-paper-50 p-4 text-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-ink-950">{g.title}</div>
                    <div className="text-ink-500 mt-0.5">{g.locationText}</div>
                  </div>
                  <span className="font-mono text-[11px] bg-civic-50 text-civic-800 border border-civic-200 px-2 py-0.5 rounded shrink-0">
                    {g.reportCount} reports
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-500 font-mono">
                  <CategoryBadge category={g.category} />
                  <span>First: {formatDateTime(g.firstReportedAt)}</span>
                  <span>Latest: {formatDateTime(g.lastReportedAt)}</span>
                </div>
                {g.complaints && g.complaints.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-paper-200">
                    {g.complaints.map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-2 bg-white border border-paper-200 rounded px-2.5 py-1.5">
                        <Link href={`/dashboard/complaints/${c.id}`} className="truncate hover:text-civic-700">
                          <span className="font-mono text-civic-700 mr-1.5">{c.ticketId}</span>
                          {c.title}
                        </Link>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <StatusBadge status={c.status} />
                          {canManage && (
                            <button
                              type="button"
                              title="Remove from group"
                              onClick={() => handleRemoveMember(g.id, c.id)}
                              className="text-ink-400 hover:text-red-700 p-0.5"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Classifier Tester */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={runAnalysis} className="lg:col-span-6 surface-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-950 flex items-center gap-2"><Brain className="h-4 w-4 text-civic-600" /> Multilingual Classifier Tester</h2>
            <select value={language} onChange={(e) => setLanguage(e.target.value as SupportedLanguage)} className="rounded border border-paper-300 bg-white px-2 py-1 text-xs text-ink-800">
              <option value="en">English</option>
              <option value="hi">Hindi / Hinglish</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-700 mb-1">Report text</label>
            <textarea required rows={4} value={text} onChange={(e) => setText(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-700 mb-1">Location context</label>
            <input value={locationText} onChange={(e) => setLocationText(e.target.value)} className="input-field" />
          </div>
          <button type="submit" disabled={analyzing} className="btn-primary w-full">
            <Sparkles className="h-4 w-4" />{analyzing ? 'Analyzing…' : 'Run Analysis'}
          </button>
        </form>

        <div className="lg:col-span-6 surface-card p-5">
          <h2 className="text-sm font-semibold text-ink-950 mb-4">Structured Output</h2>
          {!analysis ? (
            <div className="h-56 flex items-center justify-center text-xs text-ink-500 text-center px-4">
              Test English, Hindi, or Hinglish complaints to verify category normalization, urgency rules, emergency escalation, and duplicate checks.
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {analysis.isEmergency && (
                <div className="rounded-md border border-red-300 bg-red-50 p-3 text-red-900 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
                  <span>{analysis.emergencyGuidance}</span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded border border-paper-200 bg-paper-50 p-3">
                  <div className="label-overline text-[10px] mb-1">Category</div>
                  <CategoryBadge category={analysis.category} />
                  <div className="text-[10px] font-mono text-ink-500 mt-1.5">{Math.round(analysis.categoryConfidence * 100)}% conf · {analysis.providerUsed}</div>
                </div>
                <div className="rounded border border-paper-200 bg-paper-50 p-3">
                  <div className="label-overline text-[10px] mb-1">Urgency</div>
                  <PriorityBadge priority={analysis.priority} />
                  <div className="text-[11px] text-ink-600 mt-1.5">{analysis.urgencyReason}</div>
                </div>
              </div>
              <div className="rounded border border-paper-200 bg-paper-50 p-3">
                <div className="label-overline text-[10px] mb-1">Recommended Department</div>
                <div className="text-ink-950 font-medium">{analysis.recommendedDepartmentName || analysis.recommendedDepartmentCode}</div>
              </div>
              <div className="rounded border border-paper-200 bg-paper-50 p-3">
                <div className="label-overline text-[10px] mb-1">Summary</div>
                <div className="text-ink-800 leading-relaxed">{analysis.summary}</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {clusters.length > 0 && (
        <div className="surface-card p-5">
          <h2 className="text-sm font-semibold text-ink-950 flex items-center gap-2 mb-4"><Layers className="h-4 w-4 text-civic-600" /> Geographic Issue Clusters ({clusters.length})</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {clusters.map((cl) => (
              <div key={cl.id} className="rounded-md border border-paper-300 bg-paper-50 p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-ink-950">{cl.label}</div>
                  <PriorityBadge priority={cl.severity} />
                </div>
                <div className="mt-2 flex items-center justify-between text-ink-600">
                  <CategoryBadge category={cl.category} />
                  <span className="font-mono text-civic-700">{cl.complaintCount} reports · {cl.radiusMeters}m</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
