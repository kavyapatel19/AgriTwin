import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

export default function FarmMap({ farms = [], height = '280px', onSelectFarm }) {
  const mapRef = useRef(null);
  const instanceRef = useRef(null);

  useEffect(() => {
    if (!mapRef.current) return;

    if (!instanceRef.current) {
      const center = farms.length && farms[0]?.coordinates?.lat
        ? [farms[0].coordinates.lat, farms[0].coordinates.lng]
        : [21.1458, 79.0882];

      instanceRef.current = L.map(mapRef.current, { scrollWheelZoom: false }).setView(center, farms.length ? 6 : 4);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(instanceRef.current);
    }

    const map = instanceRef.current;
    // Clear existing circle markers
    map.eachLayer((layer) => {
      if (layer instanceof L.CircleMarker) map.removeLayer(layer);
    });

    const bounds = [];
    farms.forEach((f) => {
      if (f.coordinates?.lat && f.coordinates?.lng) {
        const latlng = [f.coordinates.lat, f.coordinates.lng];
        bounds.push(latlng);
        const marker = L.circleMarker(latlng, {
          radius: 9,
          color: '#166534',
          fillColor: '#84CC16',
          fillOpacity: 0.9,
          weight: 2,
        }).addTo(map);
        marker.bindPopup(
          `<div style="font-family:sans-serif;font-size:12px;">
            <strong>${f.name}</strong><br/>
            ${f.location} (${f.totalArea} ${f.areaUnit || 'acres'})<br/>
            Soil: ${f.soilType} | Irrigation: ${f.irrigationMethod}
          </div>`
        );
        if (onSelectFarm) {
          marker.on('click', () => onSelectFarm(f));
        }
      }
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [30, 30] });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 9);
    }
  }, [farms, onSelectFarm]);

  useEffect(() => {
    return () => {
      if (instanceRef.current) {
        instanceRef.current.remove();
        instanceRef.current = null;
      }
    };
  }, []);

  return <div ref={mapRef} style={{ height }} className="w-full rounded-xl overflow-hidden border border-slate-200 z-0" />;
}
