import Link from 'next/link';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Database,
  Globe2,
  Languages,
  MapPin,
  Mic,
  PhoneCall,
  Route,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { LiveVoiceSimulator } from '@/components/voice/LiveVoiceSimulator';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Citizen Calls Naturally',
    desc: 'A citizen dials a Twilio Voice number or opens the web voice simulator and speaks in English or Hindi—no apps, no forms.',
    icon: PhoneCall,
  },
  {
    step: '02',
    title: 'AI Understands & Verifies',
    desc: 'ConversationRelay streams speech over WebSocket. Our orchestrator asks one focused question at a time, checks emergencies, and extracts location.',
    icon: Brain,
  },
  {
    step: '03',
    title: 'Tools Act on the Database',
    desc: 'Validated backend tools search for duplicates, look up configured departments, score urgency, and generate a unique ticket ID.',
    icon: Wrench,
  },
  {
    step: '04',
    title: 'Teams Track & Resolve',
    desc: 'Administrators triage on an interactive OpenStreetMap dashboard with full audit trails. AI never autonomously closes complaints.',
    icon: MapPin,
  },
];

const FEATURES = [
  {
    icon: Mic,
    title: 'Twilio ConversationRelay Ready',
    desc: 'Native TwiML webhook with X-Twilio-Signature verification and dual-protocol WebSocket server supporting live calls and browser simulation.',
  },
  {
    icon: Languages,
    title: 'Multilingual by Design',
    desc: 'English and Hindi/Hinglish out of the box with auto script detection and extensible organization-level language configuration.',
  },
  {
    icon: ShieldCheck,
    title: 'Safety & Human-in-the-Loop',
    desc: 'Emergency keywords escalate immediately to regional services (112/911/999). Status transitions block AI from resolving tickets.',
  },
  {
    icon: Route,
    title: 'Duplicate & Cluster Detection',
    desc: 'Jaccard lexical similarity combined with Haversine proximity flags overlapping reports and builds geographic issue clusters.',
  },
  {
    icon: Globe2,
    title: 'Global Multi-City Architecture',
    desc: 'Organization-isolated PostgreSQL schema supports any country, city coordinates, emergency number, and municipal department roster.',
  },
  {
    icon: Database,
    title: '₹0 Local-First Engineering',
    desc: 'Runs completely free with deterministic AI fallback, persistent local demo store, and seamless switch to Supabase + free-tier Gemini.',
  },
];

const TECH_STACK = [
  { name: 'Twilio Voice', role: 'PSTN & ConversationRelay' },
  { name: 'Next.js 14', role: 'App Router & SSR UI' },
  { name: 'Express + ws', role: 'REST & Real-time Voice WS' },
  { name: 'PostgreSQL / Supabase', role: '12-table RLS Schema' },
  { name: 'Leaflet + OSM', role: 'Interactive Civic Map' },
  { name: 'Zod + TypeScript', role: 'End-to-End Validation' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 overflow-x-clip">
      {/* Subtle Ambient Background */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-radial-grid opacity-40" />
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[520px] w-[960px] rounded-full bg-blue-600/15 blur-[130px]" />
        <div className="absolute top-[38%] -right-40 h-[420px] w-[520px] rounded-full bg-violet-600/10 blur-[120px]" />
      </div>

      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-navy-950/80 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <BrandLogo subtitle />
          <nav className="hidden md:flex items-center gap-7 text-sm text-slate-300">
            <a href="#how-it-works" className="hover:text-white transition">How it Works</a>
            <a href="#features" className="hover:text-white transition">Capabilities</a>
            <a href="#voice-demo" className="hover:text-white transition">Voice AI Demo</a>
            <a href="#architecture" className="hover:text-white transition">Technology</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link href="/voice-demo" className="btn-secondary hidden sm:inline-flex py-1.5 px-3 text-xs">
              <Mic className="h-3.5 w-3.5 text-cyan-400" />
              Try Voice AI
            </Link>
            <Link href="/login" className="btn-primary py-1.5 px-3.5 text-xs">
              Admin Console
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-16 pb-20 md:pt-24 md:pb-28">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-medium text-cyan-200 mb-6">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            International Twilio Voice AI Hackathon Submission
          </div>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
            Your City Has a Voice.{' '}
            <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400 bg-clip-text text-transparent">
              Now It Has a Platform.
            </span>
          </h1>
          <p className="mt-6 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            CivicPulse turns everyday phone calls into structured civic action. Citizens report potholes, water disruptions, drainage failures, and broken streetlights through natural AI conversations—routed intelligently to configured municipal departments.
          </p>
          <p className="mt-2 text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
            Every Voice Matters. Every Issue Gets a Voice.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link href="/voice-demo" className="btn-primary px-6 py-3 text-sm">
              <PhoneCall className="h-4 w-4" />
              Launch Interactive Voice Demo
            </Link>
            <Link href="/login" className="btn-secondary px-6 py-3 text-sm">
              Open Admin Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Transparent capability bar (no fake statistics) */}
          <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-3xl mx-auto">
            {[
              { label: 'Relational Tables', value: '12 PostgreSQL' },
              { label: 'Backend AI Tools', value: '6 Validated' },
              { label: 'Initial Languages', value: 'EN + HI' },
              { label: 'Development Cost', value: '₹0 Local-First' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-white/[0.08] bg-navy-900/60 px-4 py-3 text-center"
              >
                <div className="text-sm font-semibold font-mono text-cyan-300">{item.value}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live Voice Demo Preview */}
      <section id="voice-demo" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-400">
              Live Voice Engine
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-white">
              Speak to the CivicPulse AI Agent
            </h2>
            <p className="mt-2 text-sm text-slate-400 max-w-2xl">
              Try a simulated call directly over our real WebSocket backend. Watch tool calls execute against the database in real time, test Hindi or English, or trigger our emergency escalation guardrail.
            </p>
          </div>
          <Link href="/voice-demo" className="btn-secondary text-xs shrink-0">
            Open Fullscreen Simulator
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <LiveVoiceSimulator />
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-white/[0.06]">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-400">Workflow</p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-white">
            From spoken report to routed ticket in seconds
          </h2>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="surface-card p-6 relative group hover:border-cyan-400/30 transition">
                <div className="flex items-center justify-between mb-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 border border-blue-400/20 text-cyan-300">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs text-slate-500">{item.step}</span>
                </div>
                <h3 className="text-base font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Key Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-white/[0.06]">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-400">Platform Capabilities</p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-white">
            Engineered like real civic infrastructure
          </h2>
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="surface-card p-6 hover:bg-navy-850 transition">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600/20 to-violet-600/20 border border-white/[0.1] text-cyan-300 mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-white">{f.title}</h3>
                <p className="mt-2 text-sm text-slate-400 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Global Impact Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-white/[0.06]">
        <div className="surface-elevated p-8 md:p-12 grid gap-8 lg:grid-cols-2 items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-400">Global Accessibility</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-white leading-tight">
              Built for cities where a phone call reaches more people than an app
            </h2>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              Civic portals often exclude senior citizens, multilingual residents, and commuters on basic phones. CivicPulse makes reporting a civic hazard as simple as placing a call—while giving municipal teams clean, auditable, deduplicated data.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-300">
              {[
                'Configurable countries, city coordinates, and emergency helplines (112, 911, 999)',
                'Privacy-by-design: phone numbers are HMAC-hashed and masked in admin views',
                'Human accountability: AI assists triage, humans authorize resolution',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {[
              { city: 'New Delhi, IN', langs: 'EN · HI', emergency: 'Dial 112' },
              { city: 'Bengaluru, IN', langs: 'EN · HI (Extensible)', emergency: 'Dial 112' },
              { city: 'London, GB', langs: 'Configurable', emergency: 'Dial 999' },
              { city: 'New York, US', langs: 'Configurable', emergency: 'Dial 911' },
            ].map((region) => (
              <div key={region.city} className="rounded-xl border border-white/[0.08] bg-navy-950/70 p-4">
                <div className="font-semibold text-white">{region.city}</div>
                <div className="text-xs text-cyan-300 font-mono mt-1">{region.langs}</div>
                <div className="text-[11px] text-slate-500 mt-2">Emergency: {region.emergency}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Technology Section */}
      <section id="architecture" className="mx-auto max-w-7xl px-4 sm:px-6 py-20 border-t border-white/[0.06]">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-400">Architecture</p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-white">Modern, auditable full-stack foundation</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {TECH_STACK.map((tech) => (
            <div key={tech.name} className="surface-card p-4 text-center">
              <div className="text-sm font-semibold text-white">{tech.name}</div>
              <div className="text-[11px] text-slate-400 mt-1">{tech.role}</div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="rounded-2xl border border-cyan-500/25 bg-gradient-to-r from-blue-950/80 via-navy-900 to-violet-950/70 p-8 md:p-12 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">Ready to explore CivicPulse?</h2>
          <p className="mt-3 text-sm text-slate-300 max-w-xl mx-auto">
            Launch the clearly labelled local demo dashboard or place a simulated voice call right now with zero paid keys required.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/login" className="btn-primary px-6 py-2.5">
              Enter Admin Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/voice-demo" className="btn-secondary px-6 py-2.5">
              Try Voice Simulator
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <BrandLogo />
          <p>CivicPulse · Open Civic Voice AI Platform · Built for the Twilio Voice AI Hackathon</p>
          <div className="flex items-center gap-4">
            <Link href="/voice-demo" className="hover:text-slate-300 transition">Voice Demo</Link>
            <Link href="/login" className="hover:text-slate-300 transition">Admin Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
