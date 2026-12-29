'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CATEGORY_META, PRIORITY_META, STATUS_META, type Complaint } from '@civicpulse/shared';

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
    const map = L.map(containerRef.current, { center, zoom, scrollWheelZoom: true });

    // Clean light architectural OpenStreetMap tiles (CartoDB Positron, ₹0 cost)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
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
            fillOpacity: 0.12,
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
      const pr = PRIORITY_META[c.priority];
      const isResolved = c.status === 'resolved' || c.status === 'closed';
      const isUrgent = c.priority === 'critical' || c.priority === 'high';
      const size = c.priority === 'critical' ? 18 : c.priority === 'high' ? 16 : 13;
      const borderColor = isResolved ? '#047857' : isUrgent ? pr.color : '#ffffff';

      const markerIcon = L.divIcon({
        className: 'civicpulse-marker',
        html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${isResolved ? '#6ee7b7' : cat.color};border:2.5px solid ${borderColor};box-shadow:0 1px 6px rgba(15,20,25,0.4);opacity:${isResolved ? 0.78 : 1};"></div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const popupHtml = `
        <div style="min-width:220px;font-size:12px;line-height:1.45;color:#0f1419;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
            <span style="font-family:monospace;font-size:11px;color:#1b4d89;font-weight:600;">${c.ticketId}</span>
            ${c.isDemo ? '<span style="font-size:9px;border:1px solid #dddad0;background:#f5f4f0;padding:1px 4px;border-radius:3px;color:#556070;">DEMO LOC</span>' : ''}
          </div>
          <div style="font-weight:600;color:#0f1419;margin-bottom:3px;">${c.title.replace(/</g, '&lt;')}</div>
          <div style="color:#556070;font-size:11px;margin-bottom:6px;">${c.locationText.replace(/</g, '&lt;')}</div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px;">
            <span style="background:${cat.color}1a;color:${cat.color};padding:1px 6px;border-radius:3px;font-size:10px;font-weight:600;">${cat.label}</span>
            <span style="background:${st.color}1a;color:${st.color};padding:1px 6px;border-radius:3px;font-size:10px;font-weight:600;">${st.label}</span>
            <span style="background:${pr.color}1a;color:${pr.color};padding:1px 6px;border-radius:3px;font-size:10px;font-weight:600;">${pr.label}</span>
          </div>
          <a href="/dashboard/complaints/${c.id}" style="color:#1b4d89;font-size:11px;font-weight:600;text-decoration:none;">Inspect ticket →</a>
        </div>
      `;

      L.marker([c.latitude!, c.longitude!], { icon: markerIcon })
        .bindPopup(popupHtml)
        .addTo(group);
    }
  }, [complaints, showClusters]);

  return <div ref={containerRef} className={`${heightClass} w-full rounded-md overflow-hidden z-0`} />;
}
