import React, { useState, useEffect } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Button, Badge } from '../components/UI';

export default function AdminSettingsLogsPage() {
  const toast = useToast();
  const [settings, setSettings] = useState(null);
  const [logs, setLogs] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/admin/settings'), api.get('/admin/audit-logs')])
      .then(([sRes, lRes]) => {
        setSettings(sRes.data.data?.settings);
        setLogs(lRes.data.data || []);
      })
      .catch((e) => toast.error(getErrorMessage(e)));
  }, [toast]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/admin/settings', settings);
      toast.success('Platform configuration saved');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Platform Settings & Audit Logs" subtitle="Manage global alert thresholds, notifications, and security audit trail." />

      {settings && (
        <SectionCard title="Global Threshold & Notification Settings" className="mb-6">
          <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Low Soil Moisture Threshold (%)</label>
              <input
                type="number"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                value={settings.thresholds?.lowSoilMoisturePct || 32}
                onChange={(e) => setSettings({ ...settings, thresholds: { ...settings.thresholds, lowSoilMoisturePct: Number(e.target.value) } })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">High Temperature Threshold (°C)</label>
              <input
                type="number"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                value={settings.thresholds?.highTemperatureC || 37}
                onChange={(e) => setSettings({ ...settings, thresholds: { ...settings.thresholds, highTemperatureC: Number(e.target.value) } })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Low Crop Health Threshold</label>
              <input
                type="number"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                value={settings.thresholds?.lowCropHealthScore || 65}
                onChange={(e) => setSettings({ ...settings, thresholds: { ...settings.thresholds, lowCropHealthScore: Number(e.target.value) } })}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
              <input
                type="checkbox"
                checked={Boolean(settings.notificationsEnabled)}
                onChange={(e) => setSettings({ ...settings, notificationsEnabled: e.target.checked })}
              />
              Enable real-time Socket.IO threshold alerts
            </label>
            <div className="flex justify-end">
              <Button type="submit" loading={saving}>Save Configuration</Button>
            </div>
          </form>
        </SectionCard>
      )}

      <SectionCard title={`System Audit Logs (${logs.length})`}>
        <div className="overflow-x-auto max-h-[420px]">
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
              {logs.map((l) => (
                <tr key={l._id}>
                  <td className="py-2 pr-3 text-slate-500">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="py-2 pr-3 font-medium text-slate-800">{l.actorEmail} ({l.actorRole})</td>
                  <td className="py-2 pr-3"><Badge variant="neutral">{l.action}</Badge></td>
                  <td className="py-2 text-slate-600">{l.resourceType} {l.resourceId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
