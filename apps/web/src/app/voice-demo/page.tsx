import Link from 'next/link';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { LiveVoiceSimulator } from '@/components/voice/LiveVoiceSimulator';

export default function VoiceDemoPage() {
  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      <header className="border-b border-white/[0.07] bg-navy-950/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/" className="btn-ghost text-xs">
              <ArrowLeft className="h-3.5 w-3.5" /> Home
            </Link>
            <BrandLogo />
          </div>
          <Link href="/dashboard" className="btn-secondary text-xs py-1.5 px-3">
            Open Admin Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-white">Interactive Voice AI Simulator</h1>
            <p className="mt-2 text-sm text-slate-400 max-w-2xl">
              Test the CivicPulse conversational agent end-to-end in English or Hindi. Every complaint created here writes to the backend database, runs duplicate detection, and generates a real ticket ID.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
            Simulated Browser Call · Live PSTN requires Twilio credentials
          </div>
        </div>

        <LiveVoiceSimulator />
      </main>
    </div>
  );
}
