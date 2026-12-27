'use client';

import React, { useEffect, useState } from 'react';
import { CATEGORY_META, COMPLAINT_CATEGORIES, type ComplaintCategory, type DepartmentWithStats } from '@civicpulse/shared';
import { Building2, Clock, Edit3, Plus, X } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

export default function DepartmentsPage() {
  const { user } = useAuth();
  const [departments, setDepartments] = useState<DepartmentWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentWithStats | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [slaHours, setSlaHours] = useState(48);
  const [categories, setCategories] = useState<ComplaintCategory[]>(['road_damage']);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isAdmin = user?.role === 'org_admin' || user?.role === 'super_admin';

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ data: DepartmentWithStats[] }>('/api/departments');
      setDepartments(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditing(null); setCode(''); setName(''); setDescription(''); setContactEmail('');
    setSlaHours(48); setCategories(['road_damage']); setIsActive(true); setError(null); setModalOpen(true);
  };

  const openEdit = (dept: DepartmentWithStats) => {
    setEditing(dept); setCode(dept.code); setName(dept.name); setDescription(dept.description);
    setContactEmail(dept.contactEmail || ''); setSlaHours(dept.slaHours); setCategories(dept.categories);
    setIsActive(dept.isActive); setError(null); setModalOpen(true);
  };

  const toggleCat = (cat: ComplaintCategory) =>
    setCategories((prev) => (prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true); setError(null);
    try {
      if (editing) {
        await apiRequest(`/api/departments/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ name, description, contactEmail: contactEmail || '', slaHours: Number(slaHours), categories, isActive }),
        });
      } else {
        await apiRequest('/api/departments', {
          method: 'POST',
          body: JSON.stringify({ code: code.toUpperCase(), name, description, contactEmail: contactEmail || '', slaHours: Number(slaHours), categories, isActive }),
        });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-paper-300">
        <div>
          <div className="label-overline text-civic-600">Routing Roster</div>
          <h1 className="font-serif text-3xl font-medium text-ink-950 mt-1">Departments</h1>
          <p className="text-sm text-ink-600 mt-1">Configure municipal teams, category mappings, and SLA targets.</p>
        </div>
        {isAdmin && (
          <button type="button" onClick={openCreate} className="btn-primary text-xs py-2">
            <Plus className="h-4 w-4" /> Add Department
          </button>
        )}
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => <div key={i} className="surface-card h-44 animate-pulse" />)}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {departments.map((d) => (
            <div key={d.id} className="surface-card p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="h-9 w-9 rounded-md bg-paper-100 border border-paper-300 flex items-center justify-center text-civic-600">
                      <Building2 className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="text-sm font-semibold text-ink-950">{d.name}</h2>
                      <div className="font-mono text-[10px] text-ink-500">{d.code}</div>
                    </div>
                  </div>
                  <span className={cn('rounded-sm border px-2 py-0.5 text-[10px] font-mono uppercase font-medium', d.isActive ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-paper-300 bg-paper-100 text-ink-500')}>
                    {d.isActive ? 'Active' : 'Paused'}
                  </span>
                </div>
                <p className="text-xs text-ink-600 mt-3 leading-relaxed">{d.description}</p>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {d.categories.map((cat) => (
                    <span key={cat} className="rounded-sm border border-paper-300 bg-paper-50 px-2 py-0.5 text-[10px] text-ink-700">
                      {CATEGORY_META[cat].label}
                    </span>
                  ))}
                </div>
              </div>
              <div className="pt-3 border-t border-paper-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3 text-ink-600 font-mono text-[11px]">
                  <span><strong className="text-ink-950">{d.openCount}</strong> open</span>
                  <span><strong className="text-emerald-700">{d.resolvedCount}</strong> resolved</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {d.slaHours}h</span>
                </div>
                {isAdmin && (
                  <button type="button" onClick={() => openEdit(d)} className="inline-flex items-center gap-1 text-civic-600 hover:underline font-medium">
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-ink-950/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-paper-200">
              <h2 className="font-serif text-xl font-medium text-ink-950">{editing ? 'Edit Department' : 'Create Department'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-ink-400 hover:text-ink-900"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              {!editing && (
                <div>
                  <label className="block text-xs font-medium text-ink-700 mb-1">Code (UPPERCASE_SNAKE)</label>
                  <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="PARKS_FORESTRY" className="input-field font-mono" />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-ink-700 mb-1">Name *</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-700 mb-1">Description</label>
                <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="input-field" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-700 mb-1">Contact Email</label>
                  <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-700 mb-1">SLA Target (hours)</label>
                  <input type="number" min={1} max={720} value={slaHours} onChange={(e) => setSlaHours(Number(e.target.value))} className="input-field" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-700 mb-2">Handled Categories *</label>
                <div className="flex flex-wrap gap-2">
                  {COMPLAINT_CATEGORIES.map((cat) => {
                    const selected = categories.includes(cat);
                    return (
                      <button key={cat} type="button" onClick={() => toggleCat(cat)} className={cn('rounded-md border px-2.5 py-1 text-xs transition', selected ? 'border-civic-600 bg-civic-50 text-civic-800 font-medium' : 'border-paper-300 bg-white text-ink-600 hover:border-ink-400')}>
                        {CATEGORY_META[cat].label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-ink-700">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                Department active and accepting automated routing
              </label>
              {error && <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900">{error}</div>}
              <div className="flex justify-end gap-2 pt-2 border-t border-paper-200">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={saving || categories.length === 0} className="btn-primary">{saving ? 'Saving…' : 'Save Department'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
