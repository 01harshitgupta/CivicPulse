'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Terminal,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import type { SupportedLanguage, VoiceStateSnapshot, VoiceToolTrace } from '@civicpulse/shared';
import { cn, WS_VOICE_URL } from '@/lib/utils';

interface ChatMessage {
  id: string;
  role: 'caller' | 'assistant' | 'system';
  content: string;
  isEmergency?: boolean;
  ticketId?: string | null;
  timestamp: string;
}

const SCENARIOS: Record<SupportedLanguage, Array<{ label: string; text: string }>> = {
  en: [
    {
      label: 'Report pothole',
      text: 'There is a huge pothole near MG Road Metro station causing danger to bikers.',
    },
    {
      label: 'Water pipe burst',
      text: 'A main water supply pipe burst outside Sector 18 market and clean water is flooding the lane.',
    },
    {
      label: 'Check ticket status',
      text: 'Can you check the status of ticket CP-IN-2026-00001?',
    },
    {
      label: 'Emergency test',
      text: 'There is a gas leak and fire near the market building!',
    },
  ],
  hi: [
    {
      label: 'गड्ढा शिकायत',
      text: 'लाजपत नगर मेट्रो गेट 2 के पास सड़क पर एक बहुत बड़ा गड्ढा है।',
    },
    {
      label: 'गंदा पानी',
      text: 'रोहिणी सेक्टर 7 में सुबह से नल में बहुत गंदा पानी आ रहा है।',
    },
    {
      label: 'स्टेटस जांचें',
      text: 'मेरा टिकट CP-IN-2026-00003 का स्टेटस बताइए।',
    },
  ],
};

export function LiveVoiceSimulator({ compact = false }: { compact?: boolean }) {
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [traces, setTraces] = useState<VoiceToolTrace[]>([]);
  const [voiceState, setVoiceState] = useState<VoiceStateSnapshot | null>(null);
  const [inputText, setInputText] = useState('');
  const [listening, setListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastTicketId, setLastTicketId] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const speak = useCallback(
    (text: string, lang: SupportedLanguage) => {
      if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
        utter.rate = 1.02;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore TTS failure in restricted browsers
      }
    },
    [ttsEnabled]
  );

  const endCall = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setListening(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'sim_end' }));
      wsRef.current.close();
    }
    wsRef.current = null;
    setConnected(false);
    setConnecting(false);
  }, []);

  useEffect(() => {
    return () => {
      endCall();
    };
  }, [endCall]);

  const startCall = useCallback(() => {
    setError(null);
    setTraces([]);
    setMessages([]);
    setLastTicketId(null);
    setConnecting(true);

    try {
      const ws = new WebSocket(WS_VOICE_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'sim_init', language, callerLabel: 'WEB-SIMULATOR' }));
      };

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'sim_ready') {
          setConnecting(false);
          setConnected(true);
          setSessionId(data.sessionId);
          setVoiceState(data.state);
          const greeting = String(data.greeting);
          setMessages([
            {
              id: `sys-${Date.now()}`,
              role: 'system',
              content: 'Connected to /ws/voice · Local Voice Simulation Mode (not a live PSTN phone call).',
              timestamp: new Date().toISOString(),
            },
            {
              id: `ai-${Date.now()}`,
              role: 'assistant',
              content: greeting,
              timestamp: new Date().toISOString(),
            },
          ]);
          speak(greeting, language);
        } else if (data.type === 'sim_tool_trace') {
          setTraces((prev) => [data.trace as VoiceToolTrace, ...prev]);
        } else if (data.type === 'sim_reply') {
          setVoiceState(data.state);
          if (data.createdTicketId) setLastTicketId(String(data.createdTicketId));
          setMessages((prev) => [
            ...prev,
            {
              id: `ai-${Date.now()}`,
              role: 'assistant',
              content: String(data.replyText),
              isEmergency: Boolean(data.isEmergency),
              ticketId: data.createdTicketId ?? null,
              timestamp: new Date().toISOString(),
            },
          ]);
          speak(String(data.replyText), data.language || language);
        } else if (data.type === 'error') {
          setError(String(data.message));
        }
      };

      ws.onerror = () => {
        setConnecting(false);
        setConnected(false);
        setError(
          `Could not connect to Voice AI WebSocket (${WS_VOICE_URL}). Ensure the backend server is running on port 4000.`
        );
      };

      ws.onclose = () => {
        setConnected(false);
        setConnecting(false);
      };
    } catch (err) {
      setConnecting(false);
      setError(err instanceof Error ? err.message : 'WebSocket connection failed');
    }
  }, [language, speak]);

  const sendMessage = useCallback(
    (text: string) => {
      const cleaned = text.trim();
      if (!cleaned || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
      setMessages((prev) => [
        ...prev,
        {
          id: `caller-${Date.now()}`,
          role: 'caller',
          content: cleaned,
          timestamp: new Date().toISOString(),
        },
      ]);
      wsRef.current.send(JSON.stringify({ type: 'sim_message', text: cleaned, language }));
      setInputText('');
    },
    [language]
  );

  const toggleMicrophone = () => {
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Browser Speech Recognition is unavailable here. Use the text box or scenario buttons below.');
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e: any) => {
      const transcript = e.results?.[0]?.[0]?.transcript;
      if (transcript) sendMessage(transcript);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <div className={cn('grid gap-5', compact ? 'lg:grid-cols-1' : 'lg:grid-cols-12')}>
      {/* Main Voice Console */}
      <div className={cn('glass-panel rounded-2xl overflow-hidden flex flex-col', compact ? '' : 'lg:col-span-7')}>
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5 bg-navy-900/90">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                'flex h-2.5 w-2.5 rounded-full',
                connected ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]' : 'bg-slate-500'
              )}
            />
            <div>
              <div className="text-sm font-semibold text-white">CivicPulse Voice AI Console</div>
              <div className="text-[11px] text-slate-400">
                Simulated Call Mode · Live Backend WebSocket (/ws/voice)
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Language Switcher */}
            <div className="flex rounded-lg border border-white/[0.1] bg-navy-950 p-0.5 text-xs">
              <button
                type="button"
                disabled={connected}
                onClick={() => setLanguage('en')}
                className={cn(
                  'rounded-md px-2.5 py-1 font-medium transition',
                  language === 'en' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                )}
              >
                English
              </button>
              <button
                type="button"
                disabled={connected}
                onClick={() => setLanguage('hi')}
                className={cn(
                  'rounded-md px-2.5 py-1 font-medium transition',
                  language === 'hi' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                )}
              >
                हिंदी
              </button>
            </div>

            <button
              type="button"
              onClick={() => setTtsEnabled((v) => !v)}
              className="btn-ghost px-2 py-1.5"
              title={ttsEnabled ? 'Mute voice output' : 'Enable voice output'}
            >
              {ttsEnabled ? <Volume2 className="h-4 w-4 text-cyan-400" /> : <VolumeX className="h-4 w-4" />}
            </button>

            {!connected ? (
              <button type="button" onClick={startCall} disabled={connecting} className="btn-primary py-1.5 px-3.5 text-xs">
                <PhoneCall className="h-3.5 w-3.5" />
                {connecting ? 'Connecting…' : 'Start Simulated Call'}
              </button>
            ) : (
              <button
                type="button"
                onClick={endCall}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25 transition"
              >
                <PhoneOff className="h-3.5 w-3.5" />
                End Call
              </button>
            )}
          </div>
        </div>

        {/* Simulation disclaimer */}
        <div className="flex items-center justify-between gap-2 bg-amber-500/10 border-b border-amber-500/20 px-5 py-2 text-[11px] text-amber-200">
          <span>
            <strong>Local Simulation Adapter:</strong> Speaks through your browser and executes real backend AI tools &amp; database writes. Not a PSTN phone call.
          </span>
          {sessionId && (
            <span className="font-mono text-amber-300/80 hidden sm:inline">
              sid:{sessionId.slice(0, 8)}
            </span>
          )}
        </div>

        {/* Transcript */}
        <div
          ref={scrollRef}
          className={cn(
            'flex-1 overflow-y-auto p-5 space-y-3.5',
            compact ? 'h-[320px]' : 'h-[400px]'
          )}
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6">
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-blue-600/25 to-cyan-500/20 border border-cyan-400/25 flex items-center justify-center mb-4">
                <Bot className="h-7 w-7 text-cyan-300" />
              </div>
              <p className="text-sm font-medium text-white">Ready to test the CivicPulse Voice Agent</p>
              <p className="text-xs text-slate-400 mt-1.5 max-w-sm leading-relaxed">
                Click <strong className="text-slate-200">Start Simulated Call</strong> to open a live WebSocket session powered by the exact same orchestrator that handles Twilio ConversationRelay calls.
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={cn(
                  'flex flex-col gap-1',
                  m.role === 'caller' && 'items-end',
                  m.role === 'system' && 'items-center'
                )}
              >
                {m.role === 'system' ? (
                  <span className="text-[11px] font-mono text-slate-500 bg-white/[0.03] border border-white/[0.06] rounded-full px-3 py-1">
                    {m.content}
                  </span>
                ) : (
                  <div
                    className={cn(
                      'max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                      m.role === 'caller'
                        ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-br-sm'
                        : m.isEmergency
                          ? 'bg-rose-500/15 border border-rose-500/40 text-rose-100 rounded-bl-sm'
                          : 'bg-navy-800/90 border border-white/[0.09] text-slate-100 rounded-bl-sm'
                    )}
                  >
                    {m.isEmergency && (
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-rose-300 mb-1">
                        <AlertTriangle className="h-3.5 w-3.5" /> Emergency Escalation
                      </div>
                    )}
                    <p>{m.content}</p>
                    {m.ticketId && (
                      <div className="mt-2 inline-flex items-center gap-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-xs font-mono text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Ticket Created: {m.ticketId}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="mx-5 mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Quick Scenarios */}
        {connected && (
          <div className="px-5 pb-2.5 flex flex-wrap gap-1.5">
            {SCENARIOS[language].map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => sendMessage(s.text)}
                className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-[11px] text-slate-300 hover:bg-cyan-500/15 hover:border-cyan-400/30 hover:text-cyan-200 transition"
              >
                {s.label}
              </button>
            ))}
          </div>
        )}

        {/* Input Row */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(inputText);
          }}
          className="border-t border-white/[0.08] p-3.5 bg-navy-900/90 flex items-center gap-2"
        >
          <button
            type="button"
            disabled={!connected}
            onClick={toggleMicrophone}
            className={cn(
              'h-10 w-10 shrink-0 rounded-xl border flex items-center justify-center transition',
              listening
                ? 'border-rose-400/60 bg-rose-500/20 text-rose-300 animate-pulse'
                : 'border-white/[0.12] bg-white/[0.04] text-slate-300 hover:text-white disabled:opacity-40'
            )}
            title="Speak using browser microphone"
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <input
            type="text"
            disabled={!connected}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              connected
                ? language === 'hi'
                  ? 'बोलें या अपनी शिकायत लिखें...'
                  : 'Speak or type your message (e.g. "Big pothole near MG Road")...'
                : 'Start simulated call first...'
            }
            className="input-field h-10"
          />
          <button type="submit" disabled={!connected || !inputText.trim()} className="btn-primary h-10 px-4">
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>

      {/* Live Tool Trace & Conversation State Panel */}
      {!compact && (
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* State Machine Card */}
          <div className="surface-card p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                <Terminal className="h-3.5 w-3.5 text-cyan-400" />
                Live Conversation State
              </div>
              {lastTicketId && (
                <Link
                  href="/dashboard/complaints"
                  className="text-[11px] font-medium text-cyan-400 hover:text-cyan-300"
                >
                  View in Dashboard →
                </Link>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg bg-navy-950/70 border border-white/[0.06] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Intent</div>
                <div className="font-mono text-cyan-300 mt-0.5">{voiceState?.intent ?? 'idle'}</div>
              </div>
              <div className="rounded-lg bg-navy-950/70 border border-white/[0.06] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Category</div>
                <div className="font-mono text-slate-200 mt-0.5">{voiceState?.category ?? '—'}</div>
              </div>
              <div className="rounded-lg bg-navy-950/70 border border-white/[0.06] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Location</div>
                <div className="font-mono text-slate-200 mt-0.5 truncate">{voiceState?.locationText ?? '—'}</div>
              </div>
              <div className="rounded-lg bg-navy-950/70 border border-white/[0.06] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Urgency</div>
                <div className="font-mono text-amber-300 mt-0.5">{voiceState?.priority ?? '—'}</div>
              </div>
            </div>
          </div>

          {/* Backend Tool Executions */}
          <div className="surface-card p-4 flex-1 flex flex-col min-h-[290px]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                <Wrench className="h-3.5 w-3.5 text-violet-400" />
                Executed Backend Tools ({traces.length})
              </div>
              <span className="text-[10px] font-mono text-slate-500">REAL DB</span>
            </div>
            <div className="space-y-2.5 overflow-y-auto max-h-[320px] pr-1">
              {traces.length === 0 ? (
                <div className="text-xs text-slate-500 py-10 text-center">
                  Tool calls (<code className="text-slate-400">get_department</code>,{' '}
                  <code className="text-slate-400">search_similar_complaints</code>,{' '}
                  <code className="text-slate-400">create_complaint</code>,{' '}
                  <code className="text-slate-400">get_complaint</code>) appear live here as the agent reasons.
                </div>
              ) : (
                traces.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-lg border border-violet-500/20 bg-navy-950/80 p-3 text-xs font-mono"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-violet-300 font-semibold">{t.toolName}()</span>
                      <span className="text-[10px] text-slate-500">{t.durationMs}ms</span>
                    </div>
                    <pre className="text-[11px] text-slate-400 whitespace-pre-wrap break-all overflow-x-auto max-h-28">
                      {JSON.stringify(t.result, null, 2)}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
