'use client';

import React, { useEffect, useState } from 'react';
import type { CallSession, Citizen } from '@civicpulse/shared';
import { PhoneCall, ShieldCheck, Users } from 'lucide-react';
import { DemoNoticeBanner } from '@/components/ui/Badges';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';

export default function CitizensPage() {
  const [citizens, setCitizens] = useState<Citizen[]>([]);
  const [sessions, setSessions] = useState<CallSession[]>([]);
  const [isDemo, setIsDemo] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<{ data: Citizen[]; isDemoData: boolean }>('/api/citizens'),
      apiRequest<{ data: CallSession[] }>('/api/voice/sessions'),
    ])
      .then(([c, s]) => { setCitizens(c.data); setIsDemo(c.isDemoData); setSessions(s.data); })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-paper-300">
        <div className="label-overline text-civic-600">Caller Directory</div>
        <h1 className="font-serif text-3xl font-medium text-ink-950 mt-1">Citizens &amp; Voice Sessions</h1>
        <p className="text-sm text-ink-600 mt-1">Phone numbers are HMAC-hashed at rest and masked across the API.</p>
      </div>

      {isDemo && <DemoNoticeBanner />}

      <div className="flex items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900">
        <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
        Privacy protection active: zero raw phone numbers are returned by backend endpoints.
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 surface-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-paper-300 bg-paper-50 flex items-center gap-2 text-sm font-semibold text-ink-950">
            <Users className="h-4 w-4 text-civic-600" /> Registered Callers ({citizens.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-paper-50 border-b border-paper-300 text-ink-500 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Citizen</th>
                  <th className="px-4 py-3">Masked Contact</th>
                  <th className="px-4 py-3">Lang</th>
                  <th className="px-4 py-3">Reports</th>
                  <th className="px-4 py-3">Last Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-200">
                {loading ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-ink-500">Loading…</td></tr>
                ) : (
                  citizens.map((c) => (
                    <tr key={c.id} className="hover:bg-paper-50">
                      <td className="px-4 py-3 font-medium text-ink-950">{c.displayName || 'Anonymous Citizen'}</td>
                      <td className="px-4 py-3 font-mono text-ink-700">{c.phoneMasked}</td>
                      <td className="px-4 py-3 font-mono text-civic-700 uppercase">{c.preferredLanguage}</td>
                      <td className="px-4 py-3 font-mono text-ink-950">{c.totalComplaints}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-ink-500">{formatDateTime(c.lastContactAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 surface-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-paper-300 bg-paper-50 flex items-center gap-2 text-sm font-semibold text-ink-950">
            <PhoneCall className="h-4 w-4 text-civic-600" /> Recent Call Sessions ({sessions.length})
          </div>
          <div className="divide-y divide-paper-200 max-h-[500px] overflow-y-auto">
            {sessions.map((s) => (
              <div key={s.id} className="p-4 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-civic-700 font-medium">
                    {s.channel === 'twilio_voice' ? 'TWILIO PSTN' : 'SIMULATOR'} · {s.language.toUpperCase()}
                  </span>
                  <span className="rounded-sm border border-paper-300 bg-paper-100 px-2 py-0.5 text-[10px] font-mono uppercase text-ink-700">
                    {s.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-ink-700 leading-relaxed">{s.summary || 'Session recorded without summary.'}</p>
                <div className="text-[11px] font-mono text-ink-500 flex items-center justify-between">
                  <span>{s.callerMasked} · Tools: {s.toolCallsCount}</span>
                  <span>{formatDateTime(s.startedAt)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
