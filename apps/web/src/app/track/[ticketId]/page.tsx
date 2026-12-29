'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { STATUS_META, type ComplaintStatus, type PublicTrackingView } from '@civicpulse/shared';
import { ArrowLeft, CheckCircle2, Circle, Clock, MapPin, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { CategoryBadge, PriorityBadge, StatusBadge } from '@/components/ui/Badges';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';

const LIFECYCLE_STEPS: ComplaintStatus[] = [
  'reported',
  'under_review',
  'assigned',
  'in_progress',
  'resolved',
  'closed',
];

function getStepState(current: ComplaintStatus, step: ComplaintStatus): 'completed' | 'current' | 'upcoming' {
  if (current === 'rejected' || current === 'reopened') {
    return step === 'reported' ? 'completed' : 'upcoming';
  }
  const currentIdx = LIFECYCLE_STEPS.indexOf(current);
  const stepIdx = LIFECYCLE_STEPS.indexOf(step);
  if (stepIdx < currentIdx) return 'completed';
  if (stepIdx === currentIdx) return 'current';
  return 'upcoming';
}

export default function TrackTicketDetailPage() {
  const { ticketId } = useParams<{ ticketId: string }>();
  const [view, setView] = useState<PublicTrackingView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    apiRequest<PublicTrackingView>(`/api/track/${encodeURIComponent(String(ticketId))}`)
      .then((res) => setView(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Ticket not found.'))
      .finally(() => setLoading(false));
  }, [ticketId]);

  return (
    <div className="min-h-screen bg-paper-100 text-ink-950 flex flex-col">
      <header className="border-b border-paper-300 bg-paper-50">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <BrandLogo subtitle />
          <Link href="/track" className="btn-secondary py-1.5 px-3 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Track Another Ticket
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 sm:px-6 py-10 space-y-6">
        {loading ? (
          <div className="surface-card h-64 animate-pulse" />
        ) : error || !view ? (
          <div className="surface-card p-8 text-center space-y-4">
            <h1 className="font-serif text-2xl font-medium text-ink-950">Ticket not found</h1>
            <p className="text-sm text-ink-600">{error || 'No record matched that ticket ID.'}</p>
            <Link href="/track" className="btn-primary inline-flex text-xs">Try another ticket ID</Link>
          </div>
        ) : (
          <>
            <div className="surface-card p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-semibold text-civic-700">{view.ticketId}</span>
                <StatusBadge status={view.status} />
                <PriorityBadge priority={view.priority} />
                <CategoryBadge category={view.category} />
                {view.isDemo && (
                  <span className="text-[10px] font-mono border border-amber-300 bg-amber-50 text-amber-900 px-1.5 py-0.5 rounded-sm">DEMO RECORD</span>
                )}
              </div>

              <h1 className="font-serif text-2xl sm:text-3xl font-medium text-ink-950">{view.title}</h1>

              <div className="grid gap-4 sm:grid-cols-3 pt-4 border-t border-paper-200 text-xs">
                <div>
                  <div className="label-overline text-[10px]">Reported Area</div>
                  <div className="text-ink-900 mt-1 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-civic-600 shrink-0" />
                    {view.locationArea}
                  </div>
                </div>
                <div>
                  <div className="label-overline text-[10px]">Assigned Department</div>
                  <div className="text-ink-900 mt-1 font-medium">{view.departmentName || 'Pending assignment'}</div>
                </div>
                <div>
                  <div className="label-overline text-[10px]">Last Updated</div>
                  <div className="font-mono text-ink-700 mt-1">{formatDateTime(view.lastUpdatedAt)}</div>
                </div>
              </div>
            </div>

            {/* Lifecycle Stepper */}
            <div className="surface-card p-6">
              <div className="label-overline text-civic-700 mb-5">Resolution Progress</div>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                {LIFECYCLE_STEPS.map((step) => {
                  const state = getStepState(view.status, step);
                  return (
                    <div
                      key={step}
                      className={`rounded-md border p-3 text-center space-y-1.5 ${
                        state === 'completed'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                          : state === 'current'
                            ? 'border-civic-600 bg-civic-50 text-civic-900'
                            : 'border-paper-200 bg-paper-50 text-ink-400'
                      }`}
                    >
                      <div className="flex justify-center">
                        {state === 'completed' ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                        ) : state === 'current' ? (
                          <Clock className="h-4 w-4 text-civic-700" />
                        ) : (
                          <Circle className="h-4 w-4 text-paper-400" />
                        )}
                      </div>
                      <div className="text-[11px] font-semibold">{STATUS_META[step].label}</div>
                    </div>
                  );
                })}
              </div>
              {(view.status === 'rejected' || view.status === 'reopened') && (
                <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Current status: <strong>{STATUS_META[view.status].label}</strong>. See the timeline below for the recorded reason.
                </div>
              )}
            </div>

            {view.resolutionNotes && (
              <div className="surface-card p-6 border-l-4 border-l-emerald-600">
                <div className="label-overline text-emerald-700 mb-2">Resolution Details</div>
                <p className="text-sm text-ink-800 leading-relaxed">{view.resolutionNotes}</p>
              </div>
            )}

            {/* Database History Timeline */}
            <div className="surface-card p-6">
              <div className="label-overline mb-4">Official Status Timeline</div>
              {view.timeline.length === 0 ? (
                <p className="text-xs text-ink-500">Submitted {formatDateTime(view.submittedAt)}. No subsequent updates logged yet.</p>
              ) : (
                <div className="space-y-4">
                  {view.timeline.map((event, idx) => (
                    <div key={`${event.timestamp}-${idx}`} className="flex gap-3 text-xs">
                      <div className="mt-1.5 h-2 w-2 rounded-full bg-civic-600 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={event.status} />
                          <span className="font-mono text-[11px] text-ink-500">{formatDateTime(event.timestamp)}</span>
                        </div>
                        {event.reason && <p className="text-ink-700 mt-1">{event.reason}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-ink-500 px-1">
              <ShieldCheck className="h-3.5 w-3.5 text-civic-600 shrink-0" />
              <span>Personal contact details and internal municipal notes are hidden on public tracking pages.</span>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
