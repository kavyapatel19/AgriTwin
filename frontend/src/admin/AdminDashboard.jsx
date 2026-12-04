import React, { useState, useEffect } from 'react';
import { Users, Tractor, Layers, Cpu, BrainCircuit, Microscope, ShieldCheck } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, StatCard, SectionCard, Badge } from '../components/UI';

export default function AdminDashboard() {
  const toast = useToast();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/admin/dashboard').then((res) => setData(res.data.data)).catch((e) => toast.error(getErrorMessage(e)));
  }, [toast]);

  if (!data) return <div className="p-8 text-sm text-slate-500">Loading admin metrics...</div>;
  const m = data.metrics;

  return (
    <div>
      <PageHeader title="System Admin Overview" subtitle="Platform-wide analytics, user counts, IoT sensor status, AI monitoring, and audit trail." />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total Users" value={m.totalUsers} subtitle={`${m.totalFarmers} Farmers • ${m.totalExperts} Experts`} icon={Users} tone="green" />
        <StatCard title="Registered Farms" value={m.totalFarms} subtitle={`${m.totalZones} Crop Zones`} icon={Tractor} tone="emerald" />
        <StatCard title="Active Sensors" value={`${m.activeSensors} / ${m.totalSensors}`} icon={Cpu} tone="lime" />
        <StatCard title="AI Predictions" value={m.totalPredictions} subtitle={`${m.totalDiseaseReports} Disease Reports`} icon={BrainCircuit} tone="amber" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <StatCard title="Farmers" value={m.totalFarmers} icon={Users} tone="green" />
        <StatCard title="Experts" value={m.totalExperts} icon={ShieldCheck} tone="emerald" />
        <StatCard title="Total Zones" value={m.totalZones} icon={Layers} tone="lime" />
        <StatCard title="Disease Reports" value={m.totalDiseaseReports} icon={Microscope} tone="amber" />
      </div>

      <SectionCard title="Recent Platform Activity & Audit Logs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2 pr-3">Timestamp</th>
                <th className="py-2 pr-3">Actor</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2">Resource</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentAuditLogs.map((log) => (
                <tr key={log._id} className="hover:bg-slate-50">
                  <td className="py-2 pr-3 text-slate-500">{new Date(log.createdAt).toLocaleString()}</td>
                  <td className="py-2 pr-3 font-medium text-slate-800">{log.actorEmail} ({log.actorRole})</td>
                  <td className="py-2 pr-3"><Badge variant="info">{log.action}</Badge></td>
                  <td className="py-2 text-slate-600">{log.resourceType} {log.resourceId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
