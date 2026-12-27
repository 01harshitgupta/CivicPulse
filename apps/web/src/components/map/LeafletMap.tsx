'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CATEGORY_META, STATUS_META, type Complaint } from '@civicpulse/shared';

interface LeafletMapProps {
  complaints: Complaint[];
  center?: [number, number];
  zoom?: number;
  showClusters?: boolean;
  heightClass?: string;
}

export default function LeafletMap({
  complaints,
  center = [22.9734, 78.6569],
  zoom = 5,
  showClusters = true,
  heightClass = 'h-[560px]',
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: true,
    });

    // Free OpenStreetMap dark-friendly CartoDB Dark Matter tiles (₹0 cost, proper attribution)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView(center, zoom, { animate: true });
  }, [center[0], center[1], zoom]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    const geoItems = complaints.filter((c) => c.latitude !== null && c.longitude !== null);

    // Simple visual clustering rings when 2+ reports fall in the same ~1km grid cell
    if (showClusters) {
      const cells = new Map<string, Complaint[]>();
      for (const c of geoItems) {
        const key = `${Math.round(c.latitude! * 100)}:${Math.round(c.longitude! * 100)}:${c.category}`;
        const list = cells.get(key) ?? [];
        list.push(c);
        cells.set(key, list);
      }
      for (const list of cells.values()) {
        if (list.length >= 2) {
          const avgLat = list.reduce((s, x) => s + x.latitude!, 0) / list.length;
          const avgLon = list.reduce((s, x) => s + x.longitude!, 0) / list.length;
          const color = CATEGORY_META[list[0].category].color;
          L.circle([avgLat, avgLon], {
            radius: 750,
            color,
            weight: 1.5,
            fillColor: color,
            fillOpacity: 0.14,
            dashArray: '4 4',
          })
            .bindTooltip(`${list.length} clustered reports · ${CATEGORY_META[list[0].category].label}`)
            .addTo(group);
        }
      }
    }

    for (const c of geoItems) {
      const cat = CATEGORY_META[c.category];
      const st = STATUS_META[c.status];
      const markerIcon = L.divIcon({
        className: 'civicpulse-marker',
        html: `<div style="width:16px;height:16px;border-radius:9999px;background:${cat.color};border:2.5px solid #040814;box-shadow:0 0 12px ${cat.color};"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });

      const popupHtml = `
        <div style="min-width:210px;font-size:12px;line-height:1.45;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
            <span style="font-family:monospace;font-size:11px;color:#22d3ee;">${c.ticketId}</span>
            ${c.isDemo ? '<span style="font-size:9px;border:1px solid rgba(255,255,255,0.2);padding:1px 4px;border-radius:4px;color:#94a3b8;">DEMO LOC</span>' : ''}
          </div>
          <div style="font-weight:600;color:#fff;margin-bottom:4px;">${c.title.replace(/</g, '&lt;')}</div>
          <div style="color:#94a3b8;font-size:11px;margin-bottom:6px;">${c.locationText.replace(/</g, '&lt;')}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
            <span style="background:${cat.color}26;color:${cat.color};padding:1px 7px;border-radius:999px;font-size:10px;font-weight:600;">${cat.label}</span>
            <span style="background:${st.color}26;color:${st.color};padding:1px 7px;border-radius:999px;font-size:10px;font-weight:600;">${st.label}</span>
          </div>
          <a href="/dashboard/complaints/${c.id}" style="color:#38bdf8;font-size:11px;font-weight:600;text-decoration:none;">Inspect ticket →</a>
        </div>
      `;

      L.marker([c.latitude!, c.longitude!], { icon: markerIcon })
        .bindPopup(popupHtml)
        .addTo(group);
    }
  }, [complaints, showClusters]);

  return <div ref={containerRef} className={`${heightClass} w-full rounded-xl overflow-hidden z-0`} />;
}
