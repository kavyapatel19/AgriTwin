import React, { useState, useEffect } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Badge } from '../components/UI';

export default function AdminFarmsSensorsPage() {
  const toast = useToast();
  const [farmsData, setFarmsData] = useState({ farms: [], zones: [] });
  const [sensors, setSensors] = useState([]);

  useEffect(() => {
    Promise.all([api.get('/admin/farms'), api.get('/admin/sensors')])
      .then(([fRes, sRes]) => {
        setFarmsData(fRes.data.data || { farms: [], zones: [] });
        setSensors(sRes.data.data || []);
      })
      .catch((e) => toast.error(getErrorMessage(e)));
  }, [toast]);

  return (
    <div>
      <PageHeader title="All Registered Farms & IoT Sensors" subtitle="Monitor every farm, zone, and connected sensor across the platform." />

      <SectionCard title={`Registered Farms (${farmsData.farms.length})`} className="mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2 pr-3">Farm Name</th>
                <th className="py-2 pr-3">Owner</th>
                <th className="py-2 pr-3">Location</th>
                <th className="py-2 pr-3">Area / Soil</th>
                <th className="py-2">Zones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {farmsData.farms.map((f) => {
                const count = farmsData.zones.filter((z) => String(z.farm) === String(f._id)).length;
                return (
                  <tr key={f._id}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-800">{f.name}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{f.owner?.name} ({f.owner?.email})</td>
                    <td className="py-2.5 pr-3">{f.location}</td>
                    <td className="py-2.5 pr-3">{f.totalArea} {f.areaUnit} • {f.soilType}</td>
                    <td className="py-2.5"><Badge variant="success">{count} zones</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title={`Sensor Devices (${sensors.length})`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2 pr-3">Device ID</th>
                <th className="py-2 pr-3">Farm / Zone</th>
                <th className="py-2 pr-3">Protocol</th>
                <th className="py-2 pr-3">Last Reading</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sensors.map((s) => (
                <tr key={s._id}>
                  <td className="py-2.5 pr-3 font-semibold text-slate-800">{s.deviceId}</td>
                  <td className="py-2.5 pr-3">{s.farm?.name} / {s.zone?.name}</td>
                  <td className="py-2.5 pr-3"><Badge variant={s.isSimulated ? 'simulated' : 'info'}>{s.isSimulated ? 'SIMULATED' : s.protocol}</Badge></td>
                  <td className="py-2.5 pr-3">Moist {s.zone?.twinState?.soilMoisture}% • Temp {s.zone?.twinState?.airTemperature}°C</td>
                  <td className="py-2.5"><Badge variant={s.status === 'online' ? 'success' : s.status === 'warning' ? 'warning' : 'danger'}>{s.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
