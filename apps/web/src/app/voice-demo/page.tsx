import Link from 'next/link';
import { ArrowLeft, Info } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { LiveVoiceSimulator } from '@/components/voice/LiveVoiceSimulator';

export default function VoiceDemoPage() {
  return (
    <div className="min-h-screen bg-paper-100 text-ink-950">
      <header className="border-b border-paper-300 bg-paper-50">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/" className="btn-ghost text-xs">
              <ArrowLeft className="h-3.5 w-3.5" /> Home
            </Link>
            <BrandLogo />
          </div>
          <Link href="/dashboard" className="btn-secondary text-xs py-1.5 px-3">
            Operations Console
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <div className="mb-7 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="label-overline text-civic-600">Voice Simulation Mode</div>
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink-950 mt-1">
              Interactive Voice AI Console
            </h1>
            <p className="mt-2 text-sm text-ink-600 max-w-2xl">
              Test English or Hindi conversations end-to-end. Created tickets are persisted to the backend database and immediately appear in the admin console.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <Info className="h-4 w-4 shrink-0 text-amber-700" />
            Simulated browser session · Live phone calls require Twilio credentials
          </div>
        </div>

        <LiveVoiceSimulator />
      </main>
    </div>
  );
}
