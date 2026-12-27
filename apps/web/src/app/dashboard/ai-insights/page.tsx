'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { type AiAnalysisResult, type IssueCluster, type SupportedLanguage } from '@civicpulse/shared';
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
      .then((res) => { setClusters(res.clusters); setDuplicates(res.duplicateGroups); setIsDemo(res.isDemoData); });
  }, []);

  const runAnalysis = async (e: React.FormEvent) => {
    e.preventDefault(); setAnalyzing(true);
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
      <div className="pb-4 border-b border-paper-300">
        <div className="label-overline text-civic-600">Intelligence Pipeline</div>
        <h1 className="font-serif text-3xl font-medium text-ink-950 mt-1">AI Insights</h1>
        <p className="text-sm text-ink-600 mt-1">Classify reports, inspect duplicate pairs, and review geographic clusters.</p>
      </div>

      {isDemo && <DemoNoticeBanner />}

      <div className="flex items-center gap-2.5 rounded-md border border-civic-200 bg-civic-50 px-3.5 py-2.5 text-xs text-civic-800">
        <ShieldAlert className="h-4 w-4 text-civic-600 shrink-0" />
        <span><strong>Human-in-the-loop rule:</strong> AI recommends category, urgency, and department only. Backend validation blocks it from resolving or rejecting complaints.</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={runAnalysis} className="lg:col-span-6 surface-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-950 flex items-center gap-2"><Brain className="h-4 w-4 text-civic-600" /> Classifier &amp; Duplicate Tester</h2>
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
              Submit text on the left to test classification, urgency rationale, emergency rules, department routing, and duplicate detection.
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
                  <div className="label-overline text-[10px] mb-1">Priority</div>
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
              {analysis.possibleDuplicates.length > 0 && (
                <div className="rounded border border-amber-300 bg-amber-50 p-3">
                  <div className="label-overline text-[10px] text-amber-800 mb-1.5">Possible Duplicates ({analysis.possibleDuplicates.length})</div>
                  <div className="space-y-1.5">
                    {analysis.possibleDuplicates.map((d) => (
                      <Link key={d.id} href={`/dashboard/complaints/${d.id}`} className="flex items-center justify-between text-amber-950 hover:underline">
                        <span className="truncate"><span className="font-mono text-amber-800 mr-1.5">{d.ticketId}</span>{d.title}</span>
                        <span className="font-mono text-[10px] shrink-0 ml-2">{Math.round(d.similarityScore * 100)}%</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="surface-card p-5">
          <h2 className="text-sm font-semibold text-ink-950 flex items-center gap-2 mb-4"><Layers className="h-4 w-4 text-civic-600" /> Geographic Issue Clusters ({clusters.length})</h2>
          {clusters.length === 0 ? (
            <p className="text-xs text-ink-500">No multi-report geographic clusters detected yet.</p>
          ) : (
            <div className="space-y-3">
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
          )}
        </div>

        <div className="surface-card p-5">
          <h2 className="text-sm font-semibold text-ink-950 mb-4">Possible Duplicate Groups ({duplicates.length})</h2>
          {duplicates.length === 0 ? (
            <p className="text-xs text-ink-500">No high-similarity duplicate pairs detected.</p>
          ) : (
            <div className="space-y-3">
              {duplicates.map((g) => (
                <div key={g.primaryId} className="rounded-md border border-amber-300 bg-amber-50/60 p-4 text-xs space-y-2">
                  <div className="font-medium text-ink-950">
                    <Link href={`/dashboard/complaints/${g.primaryId}`} className="font-mono text-civic-700 mr-2 hover:underline">{g.primaryTicketId}</Link>
                    {g.primaryTitle}
                  </div>
                  <div className="pl-3 border-l-2 border-amber-400 space-y-1.5">
                    {g.candidates.map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-2 text-ink-800">
                        <Link href={`/dashboard/complaints/${c.id}`} className="truncate hover:text-civic-700">
                          <span className="font-mono text-amber-800 mr-1.5">{c.ticketId}</span>{c.title}
                        </Link>
                        <span className="font-mono text-[10px] text-amber-900 shrink-0">{Math.round(c.similarityScore * 100)}% · {c.reason}</span>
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
