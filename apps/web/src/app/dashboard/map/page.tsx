'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  CATEGORY_META,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  STATUS_META,
  type City,
  type Complaint,
  type PaginatedResult,
} from '@civicpulse/shared';
import { Layers, MapPin } from 'lucide-react';
import { DemoNoticeBanner } from '@/components/ui/Badges';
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
  const [cityFilter, setCityFilter] = useState('');
  const [showClusters, setShowClusters] = useState(true);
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
    return complaints.filter((c) => {
      if (categoryFilter && c.category !== categoryFilter) return false;
      if (statusFilter && c.status !== statusFilter) return false;
      if (cityFilter && c.cityId !== cityFilter) return false;
      return true;
    });
  }, [complaints, categoryFilter, statusFilter, cityFilter]);

  const mappedCount = filtered.filter((c) => c.latitude !== null && c.longitude !== null).length;
  const unmappedCount = filtered.length - mappedCount;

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
            Leaflet &amp; OpenStreetMap · {mappedCount} geocoded reports
            {unmappedCount > 0 ? ` (${unmappedCount} voice/web reports intentionally have no fabricated GPS)` : ''}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowClusters((v) => !v)}
          className={showClusters ? 'btn-primary text-xs py-1.5' : 'btn-secondary text-xs py-1.5'}
        >
          <Layers className="h-3.5 w-3.5" />
          Cluster Rings: {showClusters ? 'ON' : 'OFF'}
        </button>
      </div>

      <DemoNoticeBanner message="Sample map markers are labelled DEMO LOC. Real voice complaints never receive invented coordinates." />

      <div className="surface-card p-4 grid gap-3 sm:grid-cols-3">
        <div>
          <label className="block label-overline mb-1">City / Region</label>
          <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="input-field py-2 text-xs">
            <option value="">All Configured Cities</option>
            {cities.map((city) => (
              <option key={city.id} value={city.id}>{city.name}, {city.stateRegion}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block label-overline mb-1">Category</label>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input-field py-2 text-xs">
            <option value="">All Categories</option>
            {COMPLAINT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{CATEGORY_META[cat].label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block label-overline mb-1">Status</label>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field py-2 text-xs">
            <option value="">All Statuses</option>
            {COMPLAINT_STATUSES.map((st) => (
              <option key={st} value={st}>{STATUS_META[st].label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-9 surface-card p-2">
          {!loading && (
            <LeafletMap complaints={filtered} center={center} zoom={zoom} showClusters={showClusters} />
          )}
        </div>
        <div className="lg:col-span-3 surface-card p-4 space-y-4">
          <div className="flex items-center gap-2 label-overline">
            <MapPin className="h-3.5 w-3.5 text-civic-600" />
            Legend
          </div>
          <div className="space-y-2">
            {COMPLAINT_CATEGORIES.map((cat) => {
              const meta = CATEGORY_META[cat];
              const count = filtered.filter((c) => c.category === cat && c.latitude !== null).length;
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
          <div className="pt-3 border-t border-paper-200 text-[11px] text-ink-500 leading-relaxed">
            Dashed rings highlight 2+ complaints of the same category located within ~1 km.
          </div>
        </div>
      </div>
    </div>
  );
}
