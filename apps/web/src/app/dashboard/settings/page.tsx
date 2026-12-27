'use client';

import React, { useEffect, useState } from 'react';
import type { AuditLogEntry, City, Organization, SupportedLanguage } from '@civicpulse/shared';
import { CheckCircle2, Globe2, Save, Server, Shield } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDateTime } from '@/lib/utils';

interface SettingsResponse {
  organization: Organization;
  cities: City[];
  auditLogs: AuditLogEntry[];
  integrations: {
    databaseMode: string;
    authMode: string;
    twilioConfigured: boolean;
    twilioSignatureValidation: boolean;
    aiProviderMode: string;
    activeAiProvider: string;
    demoModeEnabled: boolean;
  };
}

export default function SettingsPage() {
  const { user, refreshProfile } = useAuth();
  const [data, setData] = useState<SettingsResponse | null>(null);
  const [name, setName] = useState('');
  const [countryCode, setCountryCode] = useState('IN');
  const [emergencyNumber, setEmergencyNumber] = useState('112');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [defaultLanguage, setDefaultLanguage] = useState<SupportedLanguage>('en');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const isAdmin = user?.role === 'org_admin' || user?.role === 'super_admin';

  useEffect(() => {
    apiRequest<SettingsResponse>('/api/settings').then((res) => {
      setData(res);
      setName(res.organization.name);
      setCountryCode(res.organization.countryCode);
      setEmergencyNumber(res.organization.emergencyNumber);
      setTimezone(res.organization.timezone);
      setDefaultLanguage(res.organization.defaultLanguage);
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await apiRequest('/api/settings/organization', {
        method: 'PATCH',
        body: JSON.stringify({ name, countryCode, emergencyNumber, timezone, defaultLanguage }),
      });
      setSavedMsg('Organization regional settings updated.');
      await refreshProfile();
    } finally {
      setSaving(false);
    }
  };

  if (!data) {
    return <div className="surface-card h-64 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Platform Settings</h1>
        <p className="text-sm text-slate-400 mt-1">
          Regional configuration, integration health, and recent system audit events.
        </p>
      </div>

      {/* Integration Health */}
      <div className="surface-card p-5">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2 mb-4">
          <Server className="h-4 w-4 text-cyan-400" /> Active Integration Status
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded-lg border border-white/[0.08] bg-navy-950/70 p-3">
            <div className="text-slate-500 text-[10px] uppercase">Database</div>
            <div className="font-mono text-white mt-1">
              {data.integrations.databaseMode === 'postgresql' ? 'PostgreSQL / Supabase' : 'Local Persistent Demo Store'}
            </div>
          </div>
          <div className="rounded-lg border border-white/[0.08] bg-navy-950/70 p-3">
            <div className="text-slate-500 text-[10px] uppercase">Twilio Voice</div>
            <div className="font-mono mt-1 text-amber-300">
              {data.integrations.twilioConfigured ? 'Live Credentials Set' : 'Simulation Mode Only'}
            </div>
          </div>
          <div className="rounded-lg border border-white/[0.08] bg-navy-950/70 p-3">
            <div className="text-slate-500 text-[10px] uppercase">AI Provider</div>
            <div className="font-mono text-cyan-300 mt-1 uppercase">
              {data.integrations.activeAiProvider}
            </div>
          </div>
          <div className="rounded-lg border border-white/[0.08] bg-navy-950/70 p-3">
            <div className="text-slate-500 text-[10px] uppercase">Twilio Signature Check</div>
            <div className="font-mono text-emerald-300 mt-1">
              {data.integrations.twilioSignatureValidation ? 'ENFORCED' : 'DISABLED'}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSave} className="lg:col-span-6 surface-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-blue-400" /> Regional &amp; Language Configuration
          </h2>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Organization / Council Name</label>
            <input disabled={!isAdmin} value={name} onChange={(e) => setName(e.target.value)} className="input-field" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Country Code (ISO-2)</label>
              <input
                disabled={!isAdmin}
                maxLength={2}
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value.toUpperCase())}
                className="input-field font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Emergency Helpline</label>
              <input
                disabled={!isAdmin}
                value={emergencyNumber}
                onChange={(e) => setEmergencyNumber(e.target.value)}
                className="input-field font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Default Voice Language</label>
              <select
                disabled={!isAdmin}
                value={defaultLanguage}
                onChange={(e) => setDefaultLanguage(e.target.value as SupportedLanguage)}
                className="input-field"
              >
                <option value="en">English (en)</option>
                <option value="hi">Hindi (hi)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Timezone</label>
              <input
                disabled={!isAdmin}
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="input-field font-mono"
              />
            </div>
          </div>

          {savedMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4" /> {savedMsg}
            </div>
          )}

          {isAdmin && (
            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Saving…' : 'Save Configuration'}
            </button>
          )}
        </form>

        <div className="lg:col-span-6 surface-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Shield className="h-4 w-4 text-violet-400" /> Recent Audit Logs
          </h2>
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1 text-xs font-mono">
            {data.auditLogs.map((l) => (
              <div key={l.id} className="rounded-lg border border-white/[0.06] bg-navy-950/70 p-2.5">
                <div className="flex items-center justify-between text-slate-200">
                  <span>{l.action}</span>
                  <span className="text-[10px] text-slate-500">{formatDateTime(l.createdAt)}</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Actor: {l.actorLabel} · Entity: {l.entityType}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
