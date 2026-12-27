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
        utter.rate = 1.0;
        window.speechSynthesis.speak(utter);
      } catch {}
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

  useEffect(() => () => endCall(), [endCall]);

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
              content: 'Connected to /ws/voice · Local simulation (not a live PSTN call)',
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
          `Cannot reach Voice AI WebSocket (${WS_VOICE_URL}). Start the backend server with npm run dev.`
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
      setError('Speech recognition is unavailable in this browser. Type below or click a scenario.');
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
      {/* Console Surface */}
      <div className={cn('surface-card overflow-hidden flex flex-col', compact ? '' : 'lg:col-span-7')}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-paper-300 px-5 py-3.5 bg-paper-50">
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                connected ? 'bg-emerald-600' : 'bg-ink-400'
              )}
            />
            <div>
              <div className="text-sm font-semibold text-ink-950">Dispatch Voice Console</div>
              <div className="text-[11px] text-ink-500 font-mono">
                {connected ? `ACTIVE · sid:${sessionId?.slice(0, 8)}` : 'STANDBY · /ws/voice'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-md border border-paper-300 bg-white p-0.5 text-xs">
              <button
                type="button"
                disabled={connected}
                onClick={() => setLanguage('en')}
                className={cn(
                  'rounded px-2.5 py-1 font-medium transition',
                  language === 'en' ? 'bg-ink-950 text-white' : 'text-ink-600 hover:text-ink-950'
                )}
              >
                EN
              </button>
              <button
                type="button"
                disabled={connected}
                onClick={() => setLanguage('hi')}
                className={cn(
                  'rounded px-2.5 py-1 font-medium transition',
                  language === 'hi' ? 'bg-ink-950 text-white' : 'text-ink-600 hover:text-ink-950'
                )}
              >
                HI
              </button>
            </div>

            <button
              type="button"
              onClick={() => setTtsEnabled((v) => !v)}
              className="btn-ghost p-2"
              title={ttsEnabled ? 'Mute voice output' : 'Enable voice output'}
            >
              {ttsEnabled ? <Volume2 className="h-4 w-4 text-civic-600" /> : <VolumeX className="h-4 w-4" />}
            </button>

            {!connected ? (
              <button type="button" onClick={startCall} disabled={connecting} className="btn-primary py-1.5 px-3 text-xs">
                <PhoneCall className="h-3.5 w-3.5" />
                {connecting ? 'Connecting…' : 'Start Call'}
              </button>
            ) : (
              <button
                type="button"
                onClick={endCall}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100 transition"
              >
                <PhoneOff className="h-3.5 w-3.5" />
                Hang Up
              </button>
            )}
          </div>
        </div>

        {/* Honest mode banner */}
        <div className="bg-amber-50 border-b border-amber-200 px-5 py-2 text-[11px] text-amber-900">
          <strong>Simulation adapter:</strong> Runs live against the backend orchestrator and database without placing a PSTN phone call.
        </div>

        {/* Transcript */}
        <div
          ref={scrollRef}
          className={cn(
            'flex-1 overflow-y-auto p-5 space-y-3 bg-white',
            compact ? 'h-[320px]' : 'h-[400px]'
          )}
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6">
              <div className="h-11 w-11 rounded-md border border-paper-300 bg-paper-100 flex items-center justify-center mb-3.5">
                <Bot className="h-5 w-5 text-civic-600" />
              </div>
              <p className="text-sm font-semibold text-ink-950">Start a simulated citizen call</p>
              <p className="text-xs text-ink-500 mt-1.5 max-w-sm leading-relaxed">
                Uses the exact same WebSocket orchestrator and database tools configured for Twilio ConversationRelay.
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
                  <span className="text-[10.5px] font-mono text-ink-500 bg-paper-100 border border-paper-200 rounded px-2.5 py-1">
                    {m.content}
                  </span>
                ) : (
                  <div
                    className={cn(
                      'max-w-[85%] rounded-md px-3.5 py-2.5 text-sm leading-relaxed border',
                      m.role === 'caller'
                        ? 'bg-ink-950 border-ink-950 text-white'
                        : m.isEmergency
                          ? 'bg-red-50 border-red-300 text-red-950'
                          : 'bg-paper-100 border-paper-300 text-ink-900'
                    )}
                  >
                    <div
                      className={cn(
                        'text-[10px] font-mono uppercase tracking-wider mb-1',
                        m.role === 'caller' ? 'text-ink-400' : m.isEmergency ? 'text-red-700 font-semibold' : 'text-ink-500'
                      )}
                    >
                      {m.role === 'caller' ? 'Caller' : m.isEmergency ? 'Emergency Escalation' : 'CivicPulse Agent'}
                    </div>
                    {m.isEmergency && (
                      <AlertTriangle className="h-3.5 w-3.5 inline mr-1.5 text-red-700" />
                    )}
                    <span>{m.content}</span>
                    {m.ticketId && (
                      <div className="mt-2 inline-flex items-center gap-1.5 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-mono text-emerald-900">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                        Ticket: {m.ticketId}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {error && (
          <div className="mx-5 mb-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900">
            {error}
          </div>
        )}

        {connected && (
          <div className="px-5 py-2.5 border-t border-paper-200 bg-paper-50 flex flex-wrap gap-1.5">
            {SCENARIOS[language].map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => sendMessage(s.text)}
                className="rounded border border-paper-300 bg-white px-2.5 py-1 text-[11px] font-medium text-ink-700 hover:border-civic-600 hover:text-civic-700 transition"
              >
                {s.label}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(inputText);
          }}
          className="border-t border-paper-300 p-3 bg-paper-50 flex items-center gap-2"
        >
          <button
            type="button"
            disabled={!connected}
            onClick={toggleMicrophone}
            className={cn(
              'h-9 w-9 shrink-0 rounded-md border flex items-center justify-center transition',
              listening
                ? 'border-red-400 bg-red-50 text-red-700'
                : 'border-paper-300 bg-white text-ink-700 hover:border-ink-400 disabled:opacity-40'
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
                  : 'Speak or type a complaint or ticket ID…'
                : 'Press Start Call to connect…'
            }
            className="input-field h-9"
          />
          <button type="submit" disabled={!connected || !inputText.trim()} className="btn-primary h-9 px-3.5">
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>

      {/* State & Tool Execution Inspector */}
      {!compact && (
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="surface-card p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 label-overline">
                <Terminal className="h-3.5 w-3.5 text-civic-600" />
                Session State
              </div>
              {lastTicketId && (
                <Link
                  href="/dashboard/complaints"
                  className="text-xs font-medium text-civic-600 hover:underline"
                >
                  Open ticket →
                </Link>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                { label: 'Intent', value: voiceState?.intent ?? 'idle' },
                { label: 'Category', value: voiceState?.category ?? '—' },
                { label: 'Location', value: voiceState?.locationText ?? '—' },
                { label: 'Urgency', value: voiceState?.priority ?? '—' },
              ].map((cell) => (
                <div key={cell.label} className="rounded border border-paper-200 bg-paper-50 p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-ink-500">{cell.label}</div>
                  <div className="font-mono text-ink-900 mt-0.5 truncate">{cell.value}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="surface-card p-4 flex-1 flex flex-col min-h-[290px]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 label-overline">
                <Wrench className="h-3.5 w-3.5 text-civic-600" />
                Backend Tool Trace ({traces.length})
              </div>
              <span className="text-[10px] font-mono text-ink-500 border border-paper-300 rounded px-1.5 py-0.5 bg-paper-50">
                DB-BACKED
              </span>
            </div>
            <div className="space-y-2.5 overflow-y-auto max-h-[320px] pr-1">
              {traces.length === 0 ? (
                <div className="text-xs text-ink-500 py-10 text-center leading-relaxed">
                  Calls to <code className="font-mono bg-paper-200 px-1 rounded">get_department</code>,{' '}
                  <code className="font-mono bg-paper-200 px-1 rounded">search_similar_complaints</code>,{' '}
                  <code className="font-mono bg-paper-200 px-1 rounded">create_complaint</code>, and{' '}
                  <code className="font-mono bg-paper-200 px-1 rounded">get_complaint</code> stream live here.
                </div>
              ) : (
                traces.map((t) => (
                  <div
                    key={t.id}
                    className="rounded border border-paper-300 bg-ink-950 text-paper-100 p-3 text-xs font-mono"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-emerald-400 font-medium">{t.toolName}()</span>
                      <span className="text-[10px] text-ink-400">{t.durationMs}ms</span>
                    </div>
                    <pre className="text-[11px] text-paper-200/85 whitespace-pre-wrap break-all overflow-x-auto max-h-28">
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
