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
    e.preventDefault(); setSaving(true); setSavedMsg(null);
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

  if (!data) return <div className="surface-card h-64 animate-pulse" />;

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-paper-300">
        <div className="label-overline text-civic-600">System Configuration</div>
        <h1 className="font-serif text-3xl font-medium text-ink-950 mt-1">Settings</h1>
        <p className="text-sm text-ink-600 mt-1">Regional setup, active adapter health, and audit log history.</p>
      </div>

      <div className="surface-card p-5">
        <h2 className="text-sm font-semibold text-ink-950 flex items-center gap-2 mb-4"><Server className="h-4 w-4 text-civic-600" /> Integration Status</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded border border-paper-200 bg-paper-50 p-3">
            <div className="label-overline text-[10px]">Database</div>
            <div className="font-mono text-ink-950 mt-1 font-medium">
              {data.integrations.databaseMode === 'postgresql' ? 'PostgreSQL / Supabase' : 'Local Demo Store (JSON)'}
            </div>
          </div>
          <div className="rounded border border-paper-200 bg-paper-50 p-3">
            <div className="label-overline text-[10px]">Twilio Voice</div>
            <div className={`font-mono mt-1 font-medium ${data.integrations.twilioConfigured ? 'text-emerald-700' : 'text-amber-800'}`}>
              {data.integrations.twilioConfigured ? 'Live Credentials Set' : 'Simulation Mode'}
            </div>
          </div>
          <div className="rounded border border-paper-200 bg-paper-50 p-3">
            <div className="label-overline text-[10px]">AI Provider</div>
            <div className="font-mono text-civic-700 mt-1 font-medium uppercase">{data.integrations.activeAiProvider}</div>
          </div>
          <div className="rounded border border-paper-200 bg-paper-50 p-3">
            <div className="label-overline text-[10px]">Signature Verification</div>
            <div className="font-mono text-emerald-700 mt-1 font-medium">
              {data.integrations.twilioSignatureValidation ? 'ENFORCED' : 'DISABLED'}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSave} className="lg:col-span-6 surface-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-ink-950 flex items-center gap-2"><Globe2 className="h-4 w-4 text-civic-600" /> Regional &amp; Language Settings</h2>
          <div>
            <label className="block text-xs font-medium text-ink-700 mb-1">Organization Name</label>
            <input disabled={!isAdmin} value={name} onChange={(e) => setName(e.target.value)} className="input-field" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink-700 mb-1">Country Code (ISO-2)</label>
              <input disabled={!isAdmin} maxLength={2} value={countryCode} onChange={(e) => setCountryCode(e.target.value.toUpperCase())} className="input-field font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-700 mb-1">Emergency Helpline</label>
              <input disabled={!isAdmin} value={emergencyNumber} onChange={(e) => setEmergencyNumber(e.target.value)} className="input-field font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink-700 mb-1">Default Voice Language</label>
              <select disabled={!isAdmin} value={defaultLanguage} onChange={(e) => setDefaultLanguage(e.target.value as SupportedLanguage)} className="input-field">
                <option value="en">English (en)</option>
                <option value="hi">Hindi (hi)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-700 mb-1">Timezone</label>
              <input disabled={!isAdmin} value={timezone} onChange={(e) => setTimezone(e.target.value)} className="input-field font-mono" />
            </div>
          </div>
          {savedMsg && (
            <div className="flex items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" /> {savedMsg}
            </div>
          )}
          {isAdmin && (
            <button type="submit" disabled={saving} className="btn-primary"><Save className="h-4 w-4" />{saving ? 'Saving…' : 'Save Configuration'}</button>
          )}
        </form>

        <div className="lg:col-span-6 surface-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-ink-950 flex items-center gap-2"><Shield className="h-4 w-4 text-civic-600" /> Recent Audit Logs</h2>
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1 text-xs font-mono">
            {data.auditLogs.map((l) => (
              <div key={l.id} className="rounded border border-paper-200 bg-paper-50 p-2.5">
                <div className="flex items-center justify-between text-ink-950">
                  <span>{l.action}</span>
                  <span className="text-[10px] text-ink-500">{formatDateTime(l.createdAt)}</span>
                </div>
                <div className="text-[11px] text-ink-500 mt-0.5">Actor: {l.actorLabel} · Entity: {l.entityType}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
