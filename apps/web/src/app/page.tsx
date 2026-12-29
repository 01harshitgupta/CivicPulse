import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Database,
  Globe2,
  Languages,
  MapPin,
  Mic,
  PhoneCall,
  Route,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { LiveVoiceSimulator } from '@/components/voice/LiveVoiceSimulator';

const WORKFLOW = [
  {
    index: '01',
    title: 'Citizen places a call',
    desc: 'Callers dial a configured Twilio Voice number or open the browser simulator and speak naturally in English or Hindi—no app download required.',
    icon: PhoneCall,
  },
  {
    index: '02',
    title: 'Structured intake over WebSocket',
    desc: 'ConversationRelay streams utterances to the orchestrator, which checks for emergencies first and asks one focused question at a time.',
    icon: Languages,
  },
  {
    index: '03',
    title: 'Validated database tools run',
    desc: 'Backend tools check for duplicate reports, resolve configured departments, score urgency transparently, and assign a unique ticket ID.',
    icon: Wrench,
  },
  {
    index: '04',
    title: 'Municipal teams triage & act',
    desc: 'Coordinators manage queues, map hotspots, and full audit trails. AI cannot autonomously mark any complaint as resolved.',
    icon: MapPin,
  },
];

const CAPABILITIES = [
  {
    icon: Mic,
    title: 'Twilio ConversationRelay',
    desc: 'TwiML webhook with X-Twilio-Signature validation feeding a dual-protocol WebSocket server for both PSTN calls and local simulation.',
  },
  {
    icon: Languages,
    title: 'Bilingual EN + HI engine',
    desc: 'Automatic script and Hinglish detection out of the box, structured so additional regional languages can be added per organization.',
  },
  {
    icon: ShieldCheck,
    title: 'Human-in-the-loop safety',
    desc: 'Emergency keywords immediately direct callers to regional helplines (112, 911, 999). Status transitions prevent AI from closing tickets.',
  },
  {
    icon: Route,
    title: 'Duplicate & cluster detection',
    desc: 'Combines Jaccard lexical similarity with Haversine proximity to flag overlapping reports and highlight geographic clusters.',
  },
  {
    icon: Globe2,
    title: 'Multi-city data isolation',
    desc: 'Row-level-secured PostgreSQL schema separates organizations, city presets, SLA windows, and municipal department rosters.',
  },
  {
    icon: Database,
    title: 'Local-first, zero-cost defaults',
    desc: 'Ships with deterministic AI fallback and a persistent local demo store, ready to switch to Supabase PostgreSQL and free-tier Gemini.',
  },
];

const STACK = [
  { name: 'Twilio Voice', role: 'PSTN & ConversationRelay' },
  { name: 'Next.js 14', role: 'App Router Frontend' },
  { name: 'Express + ws', role: 'REST & Voice WebSocket' },
  { name: 'PostgreSQL', role: '12-Table Supabase Schema' },
  { name: 'Leaflet / OSM', role: 'Civic Street Mapping' },
  { name: 'Zod + TypeScript', role: 'Strict Contract Validation' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-paper-100 text-ink-950">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-paper-300 bg-paper-50/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <BrandLogo subtitle />
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-600">
            <a href="#workflow" className="hover:text-ink-950 transition">Workflow</a>
            <a href="#capabilities" className="hover:text-ink-950 transition">Capabilities</a>
            <a href="#voice-demo" className="hover:text-ink-950 transition">Voice Simulator</a>
            <a href="#stack" className="hover:text-ink-950 transition">Architecture</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link href="/track" className="btn-ghost hidden sm:inline-flex py-1.5 px-3 text-xs">
              Track Ticket
            </Link>
            <Link href="/voice-demo" className="btn-secondary hidden sm:inline-flex py-1.5 px-3 text-xs">
              Voice Demo
            </Link>
            <Link href="/login" className="btn-primary py-1.5 px-3.5 text-xs">
              Admin Console
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Editorial Hero */}
      <section className="border-b border-paper-300 bg-paper-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16 md:py-24 grid gap-12 lg:grid-cols-12 items-end">
          <div className="lg:col-span-8">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-civic-600 mb-5">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Twilio Voice AI Hackathon · Open Civic Infrastructure
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[62px] font-medium tracking-[-0.02em] text-ink-950 leading-[1.06]">
              Your City Has a Voice.{' '}
              <span className="italic text-civic-600">Now It Has a Platform.</span>
            </h1>
            <p className="mt-6 text-base sm:text-lg text-ink-600 max-w-2xl leading-relaxed">
              CivicPulse turns everyday phone calls into structured municipal tickets. Citizens report potholes, water outages, drainage failures, and broken streetlights through natural AI conversations—deduplicated and routed to the right city department.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/voice-demo" className="btn-primary px-5 py-2.5 text-sm">
                <PhoneCall className="h-4 w-4" />
                Try Voice Simulator
              </Link>
              <Link href="/login" className="btn-secondary px-5 py-2.5 text-sm">
                Open Admin Dashboard
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Right column specification ledger */}
          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-paper-300 pt-6 lg:pt-0 lg:pl-8">
            <div className="label-overline mb-4">Platform Specification</div>
            <dl className="divide-y divide-paper-200 text-sm">
              {[
                { label: 'Tagline', value: 'Every Issue Gets a Voice' },
                { label: 'Database Schema', value: '12 PostgreSQL tables' },
                { label: 'Voice Tools', value: '6 validated endpoints' },
                { label: 'Languages', value: 'English & Hindi' },
                { label: 'Local Setup Cost', value: '₹0 (Demo Adapter)' },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between py-2.5 gap-4">
                  <dt className="text-ink-500">{row.label}</dt>
                  <dd className="font-mono text-xs font-medium text-ink-900">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Interactive Voice Demo Section */}
      <section id="voice-demo" className="mx-auto max-w-7xl px-4 sm:px-6 py-16 md:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="label-overline text-civic-600">Interactive Demonstration</div>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-ink-950 mt-2">
              Test the voice agent against the live backend
            </h2>
            <p className="mt-2 text-sm text-ink-600 max-w-2xl">
              Open a simulated call over WebSocket (<code className="font-mono text-xs bg-paper-200 px-1.5 py-0.5 rounded">/ws/voice</code>) using the same orchestrator built for Twilio ConversationRelay. Inspect every tool call as it runs against the database.
            </p>
          </div>
          <Link href="/voice-demo" className="btn-secondary text-xs shrink-0">
            Fullscreen Console
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <LiveVoiceSimulator />
      </section>

      {/* Workflow */}
      <section id="workflow" className="border-t border-paper-300 bg-paper-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16 md:py-20">
          <div className="max-w-xl mb-12">
            <div className="label-overline text-civic-600">How It Works</div>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-ink-950 mt-2">
              From phone conversation to tracked municipal ticket
            </h2>
          </div>
          <div className="grid gap-px bg-paper-300 border border-paper-300 rounded-lg overflow-hidden sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.index} className="bg-white p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="font-mono text-xs font-semibold text-civic-600">{item.index}</span>
                      <Icon className="h-4 w-4 text-ink-500" />
                    </div>
                    <h3 className="text-[15px] font-semibold text-ink-950">{item.title}</h3>
                    <p className="mt-2 text-sm text-ink-600 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section id="capabilities" className="mx-auto max-w-7xl px-4 sm:px-6 py-16 md:py-20 border-t border-paper-300">
        <div className="max-w-xl mb-12">
          <div className="label-overline text-civic-600">Core Capabilities</div>
          <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-ink-950 mt-2">
            Designed for accountability, not demos
          </h2>
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.title} className="surface-card p-6 hover:border-ink-400/70 transition">
                <div className="flex h-9 w-9 items-center justify-center rounded-md border border-paper-300 bg-paper-100 text-civic-600 mb-4">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="text-[15px] font-semibold text-ink-950">{c.title}</h3>
                <p className="mt-2 text-sm text-ink-600 leading-relaxed">{c.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Regional Adaptability */}
      <section className="border-t border-paper-300 bg-ink-950 text-paper-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16 md:py-20 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-paper-300">
              Global Deployment Model
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium mt-3 leading-tight text-white">
              Built for any city where a voice call reaches more residents than an app.
            </h2>
            <p className="mt-4 text-sm text-ink-400 leading-relaxed max-w-lg">
              Municipal portals often leave behind seniors, multilingual residents, and commuters on basic phones. CivicPulse supports organization-level cities, languages, SLAs, and emergency numbers from one codebase.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-paper-200">
              {[
                'Configurable country codes, timezones, and emergency helplines',
                'Caller phone numbers HMAC-hashed at rest and masked in UI tables',
                'Explicit human sign-off required to resolve or reject complaints',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-3">
            {[
              { city: 'New Delhi', country: 'India', langs: 'EN · HI', emergency: '112' },
              { city: 'Bengaluru', country: 'India', langs: 'EN · HI', emergency: '112' },
              { city: 'London', country: 'United Kingdom', langs: 'Configurable', emergency: '999' },
              { city: 'New York', country: 'United States', langs: 'Configurable', emergency: '911' },
            ].map((r) => (
              <div key={r.city} className="rounded-lg border border-white/10 bg-white/[0.03] p-5">
                <div className="text-xs text-ink-400">{r.country}</div>
                <div className="text-lg font-medium text-white mt-0.5">{r.city}</div>
                <div className="mt-4 flex items-center justify-between text-xs font-mono text-paper-300 border-t border-white/10 pt-3">
                  <span>{r.langs}</span>
                  <span>SOS {r.emergency}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stack */}
      <section id="stack" className="mx-auto max-w-7xl px-4 sm:px-6 py-16 md:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="label-overline text-civic-600">Technology Stack</div>
            <h2 className="font-serif text-3xl font-medium text-ink-950 mt-2">
              Maintainable, auditable components
            </h2>
          </div>
          <Link href="/login" className="btn-primary text-xs py-2">
            Open Operations Console
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {STACK.map((t) => (
            <div key={t.name} className="surface-card p-4">
              <div className="text-sm font-semibold text-ink-950">{t.name}</div>
              <div className="text-xs text-ink-500 mt-1">{t.role}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-paper-300 bg-paper-50 py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-500">
          <BrandLogo />
          <p>CivicPulse · Voice-First Civic Intelligence Platform · Twilio Voice AI Hackathon</p>
          <div className="flex items-center gap-5 font-medium text-ink-700">
            <Link href="/voice-demo" className="hover:text-civic-600 transition">Voice Simulator</Link>
            <Link href="/login" className="hover:text-civic-600 transition">Admin Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
