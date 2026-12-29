'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Search, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';

export default function TrackTicketPage() {
  const router = useRouter();
  const [ticketId, setTicketId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = ticketId.trim().toUpperCase();
    if (!/^[A-Z0-9-]{4,40}$/.test(cleaned)) {
      setError('Enter a valid ticket ID (for example: CP-IN-2026-00001).');
      return;
    }
    setError(null);
    router.push(`/track/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-screen bg-paper-100 text-ink-950 flex flex-col">
      <header className="border-b border-paper-300 bg-paper-50">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <BrandLogo subtitle />
          <div className="flex items-center gap-3 text-xs">
            <Link href="/voice-demo" className="text-ink-600 hover:text-ink-950 font-medium">Voice Demo</Link>
            <Link href="/login" className="btn-secondary py-1.5 px-3 text-xs">Admin Console</Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-lg space-y-6">
          <div className="space-y-2 text-center">
            <div className="label-overline text-civic-600">Citizen Tracking Portal</div>
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink-950">Track your civic report</h1>
            <p className="text-sm text-ink-600">
              Enter the ticket ID provided during your voice call or submission to view live status updates and resolution notes.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="surface-card p-6 space-y-4">
            <div>
              <label htmlFor="ticketId" className="block text-xs font-medium text-ink-700 mb-1.5">
                Complaint Ticket ID
              </label>
              <div className="relative">
                <Search className="h-4 w-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="ticketId"
                  type="text"
                  value={ticketId}
                  onChange={(e) => setTicketId(e.target.value)}
                  placeholder="e.g., CP-IN-2026-00001"
                  className="input-field pl-9 font-mono uppercase"
                  autoComplete="off"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900">{error}</div>
            )}

            <button type="submit" className="btn-primary w-full justify-center">
              Track Status
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="flex items-start gap-2.5 rounded-md border border-paper-300 bg-paper-50 px-4 py-3 text-xs text-ink-600">
            <ShieldCheck className="h-4 w-4 text-civic-600 shrink-0 mt-0.5" />
            <span>
              Public lookups are rate-limited and never display personal phone numbers, email addresses, internal staff notes, or other citizens&apos; complaints.
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
