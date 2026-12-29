'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  CATEGORY_META,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  STATUS_META,
  type City,
  type Complaint,
  type PaginatedResult,
} from '@civicpulse/shared';
import { Layers, List, Map as MapIcon, MapPin, Search } from 'lucide-react';
import { CategoryBadge, DemoNoticeBanner, PriorityBadge, StatusBadge } from '@/components/ui/Badges';
import { apiRequest } from '@/lib/api';

const LeafletMap = dynamic(() => import('@/components/map/LeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="h-[560px] w-full rounded-md bg-paper-200 border border-paper-300 flex items-center justify-center text-sm text-ink-500">
      Loading OpenStreetMap layer…
    </div>
  ),
});

export default function InteractiveMapPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [locationSearch, setLocationSearch] = useState('');
  const [showClusters, setShowClusters] = useState(true);
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<PaginatedResult<Complaint>>('/api/complaints?pageSize=200'),
      apiRequest<{ cities: City[] }>('/api/settings'),
    ])
      .then(([compRes, settingsRes]) => {
        setComplaints(compRes.data);
        setCities(settingsRes.cities);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();
    const fromMs = fromDate ? new Date(fromDate).getTime() : null;
    const toMs = toDate ? new Date(`${toDate}T23:59:59.999Z`).getTime() : null;
    return complaints.filter((c) => {
      if (categoryFilter && c.category !== categoryFilter) return false;
      if (statusFilter && c.status !== statusFilter) return false;
      if (priorityFilter && c.priority !== priorityFilter) return false;
      if (cityFilter && c.cityId !== cityFilter) return false;
      if (q && !`${c.locationText} ${c.landmark ?? ''} ${c.title} ${c.ticketId}`.toLowerCase().includes(q)) return false;
      const ms = new Date(c.createdAt).getTime();
      if (fromMs !== null && ms < fromMs) return false;
      if (toMs !== null && ms > toMs) return false;
      return true;
    });
  }, [complaints, categoryFilter, statusFilter, priorityFilter, cityFilter, locationSearch, fromDate, toDate]);

  const mapped = filtered.filter((c) => c.latitude !== null && c.longitude !== null);
  const unmapped = filtered.filter((c) => c.latitude === null || c.longitude === null);

  // Repeated problem areas computed strictly from real location text
  const repeatedAreas = useMemo(() => {
    const counts = new Map<string, { area: string; count: number; urgent: number }>();
    for (const c of filtered) {
      const area = c.locationText.split(',')[0].trim();
      const key = area.toLowerCase();
      const existing = counts.get(key) ?? { area, count: 0, urgent: 0 };
      existing.count += 1;
      if (c.priority === 'high' || c.priority === 'critical') existing.urgent += 1;
      counts.set(key, existing);
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count || b.urgent - a.urgent).slice(0, 5);
  }, [filtered]);

  const selectedCity = cities.find((c) => c.id === cityFilter);
  const center: [number, number] = selectedCity
    ? [selectedCity.latitude, selectedCity.longitude]
    : [22.9734, 78.6569];
  const zoom = selectedCity ? selectedCity.defaultZoom : 5;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-paper-300">
        <div>
          <div className="label-overline text-civic-600">Geographic View</div>
          <h1 className="font-serif text-3xl font-medium text-ink-950 mt-1">Interactive Civic Map</h1>
          <p className="text-sm text-ink-600 mt-1">
            OpenStreetMap (CartoDB Positron) · {mapped.length} geocoded
            {unmapped.length > 0 ? ` · ${unmapped.length} without coordinates (listed below, never fabricated)` : ''}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-paper-300 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium ${viewMode === 'map' ? 'bg-ink-950 text-white' : 'text-ink-600 hover:bg-paper-50'}`}
            >
              <MapIcon className="h-3.5 w-3.5" /> Map
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium ${viewMode === 'list' ? 'bg-ink-950 text-white' : 'text-ink-600 hover:bg-paper-50'}`}
            >
              <List className="h-3.5 w-3.5" /> List
            </button>
          </div>
          {viewMode === 'map' && (
            <button
              type="button"
              onClick={() => setShowClusters((v) => !v)}
              className={showClusters ? 'btn-primary text-xs py-1.5' : 'btn-secondary text-xs py-1.5'}
            >
              <Layers className="h-3.5 w-3.5" />
              Clusters: {showClusters ? 'ON' : 'OFF'}
            </button>
          )}
        </div>
      </div>

      <DemoNoticeBanner message="Markers use real stored coordinates only. Complaints without GPS coordinates are never placed on the map arbitrarily." />

      <div className="surface-card p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="h-4 w-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={locationSearch}
              onChange={(e) => setLocationSearch(e.target.value)}
              placeholder="Search area, street, landmark, ticket…"
              className="input-field pl-9 py-1.5 text-xs"
            />
          </div>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input-field py-1.5 text-xs">
            <option value="">All Categories</option>
            {COMPLAINT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{CATEGORY_META[cat].label}</option>
            ))}
          </select>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="input-field py-1.5 text-xs">
            <option value="">All Urgencies</option>
            {COMPLAINT_PRIORITIES.map((p) => (
              <option key={p} value={p}>{p.toUpperCase()}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field py-1.5 text-xs">
            <option value="">All Statuses</option>
            {COMPLAINT_STATUSES.map((st) => (
              <option key={st} value={st}>{STATUS_META[st].label}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-paper-200 text-xs">
          <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="input-field py-1 text-xs w-auto min-w-[180px]">
            <option value="">All Configured Cities</option>
            {cities.map((city) => (
              <option key={city.id} value={city.id}>{city.name}, {city.stateRegion}</option>
            ))}
          </select>
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-ink-500">
            <span>From</span>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="input-field py-1 px-2 text-xs w-auto" />
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-ink-500">
            <span>To</span>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="input-field py-1 px-2 text-xs w-auto" />
          </div>
        </div>
      </div>

      {viewMode === 'map' ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-9 surface-card p-2">
            {!loading && (
              <LeafletMap complaints={mapped} center={center} zoom={zoom} showClusters={showClusters} />
            )}
          </div>
          <div className="lg:col-span-3 space-y-4">
            <div className="surface-card p-4 space-y-3">
              <div className="flex items-center gap-2 label-overline">
                <MapPin className="h-3.5 w-3.5 text-civic-600" /> Legend (Mapped)
              </div>
              <div className="space-y-1.5">
                {COMPLAINT_CATEGORIES.map((cat) => {
                  const meta = CATEGORY_META[cat];
                  const count = mapped.filter((c) => c.category === cat).length;
                  return (
                    <div key={cat} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-ink-700">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: meta.color }} />
                        {meta.label}
                      </span>
                      <span className="font-mono text-ink-500">{count}</span>
                    </div>
                  );
                })}
              </div>
              <div className="pt-2 border-t border-paper-200 text-[11px] text-ink-500 leading-relaxed">
                Larger ringed markers indicate high/critical urgency. Green translucent markers indicate resolved/closed tickets. Dashed rings group 2+ same-category reports within ~1 km.
              </div>
            </div>

            <div className="surface-card p-4 space-y-2.5">
              <div className="label-overline">Repeated Problem Areas</div>
              {repeatedAreas.length === 0 ? (
                <p className="text-xs text-ink-500">No complaints match current filters.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {repeatedAreas.map((a) => (
                    <div key={a.area} className="flex items-center justify-between gap-2">
                      <span className="truncate text-ink-800">{a.area}</span>
                      <span className="font-mono text-[11px] text-ink-500 shrink-0">
                        {a.count}{a.urgent > 0 ? ` (${a.urgent} urgent)` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[10px] text-ink-400 pt-1">Counted directly from recorded location text — not a predictive model.</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="divide-y divide-paper-200">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-ink-500">No complaints match your filters.</div>
            ) : (
              filtered.map((c) => (
                <Link key={c.id} href={`/dashboard/complaints/${c.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-paper-50 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-civic-700 font-medium">{c.ticketId}</span>
                      <span className="font-medium text-ink-950 truncate">{c.title}</span>
                    </div>
                    <div className="text-ink-500 mt-0.5">{c.locationText}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <CategoryBadge category={c.category} />
                    <PriorityBadge priority={c.priority} />
                    <StatusBadge status={c.status} />
                    <span className="font-mono text-[10px] text-ink-400">
                      {c.latitude !== null ? `${c.latitude.toFixed(3)}, ${c.longitude?.toFixed(3)}` : 'No GPS'}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      )}

      {unmapped.length > 0 && (
        <div className="surface-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-950">
              Location unavailable — no coordinates fabricated ({unmapped.length})
            </h2>
            <span className="text-[11px] font-mono text-ink-500">Displayed in list only</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {unmapped.map((c) => (
              <Link key={c.id} href={`/dashboard/complaints/${c.id}`} className="rounded-md border border-paper-300 bg-paper-50 p-3 text-xs hover:border-civic-600 transition">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-civic-700 font-medium">{c.ticketId}</span>
                  <StatusBadge status={c.status} />
                </div>
                <div className="font-medium text-ink-950 truncate mt-1">{c.title}</div>
                <div className="text-ink-500 truncate mt-0.5">{c.locationText}</div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
