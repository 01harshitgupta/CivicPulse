'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CATEGORY_META,
  type AiAnalysisResult,
  type IssueCluster,
  type SupportedLanguage,
} from '@civicpulse/shared';
import { AlertTriangle, Brain, Layers, ShieldAlert, Sparkles } from 'lucide-react';
import { CategoryBadge, DemoNoticeBanner, PriorityBadge } from '@/components/ui/Badges';
import { apiRequest } from '@/lib/api';

interface DuplicateGroup {
  primaryTicketId: string;
  primaryId: string;
  primaryTitle: string;
  category: string;
  locationText: string;
  candidates: Array<{
    id: string;
    ticketId: string;
    title: string;
    similarityScore: number;
    distanceMeters: number | null;
    reason: string;
  }>;
}

export default function AiInsightsPage() {
  const [text, setText] = useState(
    'Large pothole near Rajiv Chowk Metro Gate 4 on Connaught Place outer circle causing danger to two-wheelers.'
  );
  const [locationText, setLocationText] = useState('Connaught Place Outer Circle, New Delhi');
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [analysis, setAnalysis] = useState<AiAnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const [clusters, setClusters] = useState<IssueCluster[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateGroup[]>([]);
  const [isDemo, setIsDemo] = useState(true);

  useEffect(() => {
    apiRequest<{ clusters: IssueCluster[]; duplicateGroups: DuplicateGroup[]; isDemoData: boolean }>('/api/ai/clusters')
      .then((res) => {
        setClusters(res.clusters);
        setDuplicates(res.duplicateGroups);
        setIsDemo(res.isDemoData);
      });
  }, []);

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">AI Intelligence Module</h1>
        <p className="text-sm text-slate-400 mt-1">
          Classify citizen reports, detect possible duplicates, score urgency transparently, and inspect geographic issue clusters.
        </p>
      </div>

      {isDemo && <DemoNoticeBanner />}

      <div className="flex items-center gap-2.5 rounded-lg border border-violet-500/25 bg-violet-500/10 px-3.5 py-2.5 text-xs text-violet-200">
        <ShieldAlert className="h-4 w-4 text-violet-400 shrink-0" />
        <span>
          <strong>Human-in-the-Loop Guarantee:</strong> AI only recommends category, urgency, department, and summary. It is blocked by backend validation from marking any complaint as Resolved or Rejected.
        </span>
      </div>

      {/* Live Analyzer Playground */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={runAnalysis} className="lg:col-span-6 surface-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Brain className="h-4 w-4 text-cyan-400" /> Live Classifier &amp; Duplicate Tester
            </h2>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="rounded-md border border-white/[0.1] bg-navy-950 px-2 py-1 text-xs text-slate-200"
            >
              <option value="en">English</option>
              <option value="hi">Hindi / Hinglish</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Citizen report text</label>
            <textarea
              required
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Location context (optional)</label>
            <input
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              className="input-field"
            />
          </div>
          <button type="submit" disabled={analyzing} className="btn-primary w-full">
            <Sparkles className="h-4 w-4" />
            {analyzing ? 'Analyzing…' : 'Run AI Intelligence Pipeline'}
          </button>
        </form>

        <div className="lg:col-span-6 surface-card p-5">
          <h2 className="text-sm font-semibold text-white mb-4">Structured Output</h2>
          {!analysis ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 text-center px-4">
              Click &ldquo;Run AI Intelligence Pipeline&rdquo; to inspect classification, urgency rationale, emergency guardrails, department recommendation, and live duplicate matches against the database.
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {analysis.isEmergency && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/15 p-3 text-rose-100 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-300 shrink-0 mt-0.5" />
                  <span>{analysis.emergencyGuidance}</span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-navy-950/70 border border-white/[0.06] p-3">
                  <div className="text-[10px] uppercase text-slate-500 mb-1">Predicted Category</div>
                  <CategoryBadge category={analysis.category} />
                  <div className="text-[10px] font-mono text-slate-400 mt-1">
                    {Math.round(analysis.categoryConfidence * 100)}% confidence · {analysis.providerUsed}
                  </div>
                </div>
                <div className="rounded-lg bg-navy-950/70 border border-white/[0.06] p-3">
                  <div className="text-[10px] uppercase text-slate-500 mb-1">Suggested Priority</div>
                  <PriorityBadge priority={analysis.priority} />
                  <div className="text-[10px] text-slate-400 mt-1">{analysis.urgencyReason}</div>
                </div>
              </div>

              <div className="rounded-lg bg-navy-950/70 border border-white/[0.06] p-3">
                <div className="text-[10px] uppercase text-slate-500 mb-1">Recommended Department</div>
                <div className="text-slate-100 font-medium">
                  {analysis.recommendedDepartmentName || analysis.recommendedDepartmentCode}
                </div>
              </div>

              <div className="rounded-lg bg-navy-950/70 border border-white/[0.06] p-3">
                <div className="text-[10px] uppercase text-slate-500 mb-1">Generated Summary</div>
                <div className="text-slate-200 leading-relaxed">{analysis.summary}</div>
              </div>

              {analysis.possibleDuplicates.length > 0 && (
                <div className="rounded-lg bg-amber-500/10 border border-amber-500/25 p-3">
                  <div className="text-[10px] uppercase text-amber-300 font-semibold mb-1.5">
                    Possible Duplicate Reports ({analysis.possibleDuplicates.length})
                  </div>
                  <div className="space-y-1.5">
                    {analysis.possibleDuplicates.map((d) => (
                      <Link
                        key={d.id}
                        href={`/dashboard/complaints/${d.id}`}
                        className="flex items-center justify-between text-amber-100 hover:underline"
                      >
                        <span className="truncate">
                          <span className="font-mono text-amber-300 mr-1.5">{d.ticketId}</span>
                          {d.title}
                        </span>
                        <span className="font-mono text-[10px] shrink-0 ml-2">
                          {Math.round(d.similarityScore * 100)}%
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Clusters & Duplicate Pairs */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="surface-card p-5">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2 mb-4">
            <Layers className="h-4 w-4 text-cyan-400" /> Geographic Issue Clusters ({clusters.length})
          </h2>
          {clusters.length === 0 ? (
            <p className="text-xs text-slate-500">No multi-report geographic clusters detected yet.</p>
          ) : (
            <div className="space-y-3">
              {clusters.map((cl) => (
                <div key={cl.id} className="rounded-xl border border-white/[0.08] bg-navy-950/60 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-white">{cl.label}</div>
                    <PriorityBadge priority={cl.severity} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-slate-400">
                    <CategoryBadge category={cl.category} />
                    <span className="font-mono text-cyan-300">{cl.complaintCount} reports · {cl.radiusMeters}m radius</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card p-5">
          <h2 className="text-sm font-semibold text-white mb-4">
            Detected Possible Duplicate Groups ({duplicates.length})
          </h2>
          {duplicates.length === 0 ? (
            <p className="text-xs text-slate-500">No high-similarity duplicate pairs detected.</p>
          ) : (
            <div className="space-y-3">
              {duplicates.map((g) => (
                <div key={g.primaryId} className="rounded-xl border border-amber-500/20 bg-navy-950/60 p-4 text-xs space-y-2">
                  <div className="font-medium text-white">
                    <Link href={`/dashboard/complaints/${g.primaryId}`} className="font-mono text-cyan-400 mr-2 hover:underline">
                      {g.primaryTicketId}
                    </Link>
                    {g.primaryTitle}
                  </div>
                  <div className="pl-3 border-l border-amber-500/40 space-y-1.5">
                    {g.candidates.map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-2 text-slate-300">
                        <Link href={`/dashboard/complaints/${c.id}`} className="truncate hover:text-cyan-300">
                          <span className="font-mono text-amber-300 mr-1.5">{c.ticketId}</span>
                          {c.title}
                        </Link>
                        <span className="font-mono text-[10px] text-amber-200 shrink-0">
                          {Math.round(c.similarityScore * 100)}% · {c.reason}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
