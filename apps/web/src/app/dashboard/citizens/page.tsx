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
      .then(([c, s]) => {
        setCitizens(c.data);
        setIsDemo(c.isDemoData);
        setSessions(s.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Citizens &amp; Voice Sessions</h1>
        <p className="text-sm text-slate-400 mt-1">
          Privacy-preserving directory. Raw phone numbers are HMAC-hashed at rest and masked in UI responses.
        </p>
      </div>

      {isDemo && <DemoNoticeBanner />}

      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2 text-xs text-emerald-200">
        <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
        Zero raw caller phone numbers exposed by the API layer.
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 surface-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.07] flex items-center gap-2 text-sm font-semibold text-white">
            <Users className="h-4 w-4 text-cyan-400" /> Registered Callers ({citizens.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-950/60 border-b border-white/[0.07] text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Citizen</th>
                  <th className="px-4 py-3">Masked Contact</th>
                  <th className="px-4 py-3">Language</th>
                  <th className="px-4 py-3">Reports</th>
                  <th className="px-4 py-3">Last Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {loading ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Loading…</td></tr>
                ) : (
                  citizens.map((c) => (
                    <tr key={c.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-medium text-white">
                        {c.displayName || 'Anonymous Citizen'}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-300">{c.phoneMasked}</td>
                      <td className="px-4 py-3 font-mono text-cyan-300 uppercase">{c.preferredLanguage}</td>
                      <td className="px-4 py-3 font-mono text-white">{c.totalComplaints}</td>
                      <td className="px-4 py-3 text-slate-400">{formatDateTime(c.lastContactAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 surface-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.07] flex items-center gap-2 text-sm font-semibold text-white">
            <PhoneCall className="h-4 w-4 text-violet-400" /> Recent Call Sessions ({sessions.length})
          </div>
          <div className="divide-y divide-white/[0.06] max-h-[500px] overflow-y-auto">
            {sessions.map((s) => (
              <div key={s.id} className="p-4 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-cyan-400">
                    {s.channel === 'twilio_voice' ? 'TWILIO PSTN' : 'SIMULATOR'} · {s.language.toUpperCase()}
                  </span>
                  <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[10px] uppercase text-slate-300">
                    {s.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-slate-300 leading-relaxed">{s.summary || 'Session recorded without summary.'}</p>
                <div className="text-[11px] text-slate-500 flex items-center justify-between">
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
