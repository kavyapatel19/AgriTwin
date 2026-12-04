import React, { useState, useEffect } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { Droplets, ShieldCheck, AlertTriangle } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Button, Badge, Modal } from '../components/UI';

export default function IrrigationPage() {
  const toast = useToast();
  const [farms, setFarms] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [recData, setRecData] = useState({ recommendations: [], tankAvailableLiters: 0, waterTankLevelPct: 0 });
  const [history, setHistory] = useState([]);
  const [approveTarget, setApproveTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadIrrigation = async (farmId) => {
    if (!farmId) return;
    try {
      const [recRes, histRes] = await Promise.all([
        api.get(`/irrigation/recommendations?farmId=${farmId}`),
        api.get(`/irrigation?farmId=${farmId}`),
      ]);
      setRecData(recRes.data.data || { recommendations: [] });
      setHistory(histRes.data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    api.get('/farms').then((res) => {
      const list = res.data.data || [];
      setFarms(list);
      if (list.length > 0) setSelectedFarmId(list[0]._id);
    });
  }, []);

  useEffect(() => {
    if (selectedFarmId) loadIrrigation(selectedFarmId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFarmId]);

  const handleApproveCycle = async () => {
    if (!approveTarget) return;
    setSubmitting(true);
    try {
      await api.post('/irrigation', {
        zoneId: approveTarget.zoneId,
        waterVolumeLiters: approveTarget.estimatedWaterLiters || 900,
        durationMinutes: approveTarget.suggestedDurationMinutes || 30,
        status: 'Completed',
        approvedByFarmer: true,
        triggerSource: 'AI_RECOMMENDED_APPROVED',
        notes: 'Farmer-approved smart irrigation cycle',
      });
      toast.success(`Irrigation cycle executed for ${approveTarget.zoneName}`);
      setApproveTarget(null);
      loadIrrigation(selectedFarmId);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const chartData = history
    .slice(0, 10)
    .reverse()
    .map((h) => ({
      date: new Date(h.executedAt).toLocaleDateString(),
      liters: h.waterVolumeLiters,
      zone: h.zone?.name || '',
    }));

  return (
    <div>
      <PageHeader
        title="Smart Irrigation Management"
        subtitle="Soil moisture & weather-driven irrigation recommendations with farmer safety approval controls."
        actions={
          <select
            value={selectedFarmId}
            onChange={(e) => setSelectedFarmId(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            {farms.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
          </select>
        }
      />

      <div className="mb-5 p-4 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-card">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-sky-50 text-sky-700">
            <Droplets className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Farm Water Tank Reserve</p>
            <p className="text-base font-bold text-slate-800">
              {recData.tankAvailableLiters?.toLocaleString() || 0} Liters ({recData.waterTankLevelPct || 0}%)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <ShieldCheck className="w-4 h-4 text-[#166534]" />
          <span>Hardware Safety Control: Valves never activate without explicit farmer approval.</span>
        </div>
      </div>

      {/* Recommendations Grid */}
      <SectionCard title="Zone-Wise Irrigation Recommendation Engine" className="mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recData.recommendations.map((rec) => (
            <div key={rec.zoneId} className="p-4 rounded-xl border border-slate-200 bg-[#F8FAF7]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-800">{rec.zoneName}</h3>
                  <p className="text-xs text-slate-500">{rec.cropType} • {rec.soilType} soil</p>
                </div>
                <Badge variant={rec.urgency === 'critical' ? 'danger' : rec.urgency === 'high' ? 'warning' : rec.irrigationRequired ? 'info' : 'success'}>
                  {rec.irrigationRequired ? `${rec.urgency.toUpperCase()} NEED` : 'HOLD'}
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-3 text-xs bg-white p-2.5 rounded-lg border border-slate-100">
                <div>
                  <p className="text-slate-400">Moisture</p>
                  <p className="font-bold text-slate-800">{rec.currentMoisture}% / {rec.targetMoisture}%</p>
                </div>
                <div>
                  <p className="text-slate-400">Est. Water</p>
                  <p className="font-bold text-sky-700">{rec.estimatedWaterLiters.toLocaleString()} L</p>
                </div>
                <div>
                  <p className="text-slate-400">Duration</p>
                  <p className="font-bold text-slate-800">{rec.suggestedDurationMinutes} min</p>
                </div>
              </div>

              <p className="text-xs text-slate-600 mt-3">{rec.explanation}</p>
              {rec.waterShortageWarning && (
                <p className="text-xs text-red-600 font-semibold mt-1.5 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Water shortage warning: exceeds current tank reserve.
                </p>
              )}

              <div className="mt-3 flex items-center justify-between">
                <span className="text-[11px] text-slate-500">{rec.recommendedSchedule}</span>
                <Button
                  size="sm"
                  variant={rec.irrigationRequired ? 'primary' : 'outline'}
                  onClick={() => setApproveTarget(rec)}
                >
                  Approve & Execute
                </Button>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SectionCard title="Water Usage Analytics (Liters)">
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="liters" name="Volume (L)" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard title="Irrigation History">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-2">Date</th>
                  <th className="py-2 pr-2">Zone</th>
                  <th className="py-2 pr-2">Volume</th>
                  <th className="py-2 pr-2">Duration</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.slice(0, 10).map((h) => (
                  <tr key={h._id}>
                    <td className="py-2 pr-2 text-slate-500">{new Date(h.executedAt).toLocaleDateString()}</td>
                    <td className="py-2 pr-2 font-medium text-slate-800">{h.zone?.name || '-'}</td>
                    <td className="py-2 pr-2 font-semibold text-sky-700">{h.waterVolumeLiters.toLocaleString()} L</td>
                    <td className="py-2 pr-2">{h.durationMinutes} min</td>
                    <td className="py-2"><Badge variant="success">{h.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      <Modal open={Boolean(approveTarget)} onClose={() => setApproveTarget(null)} title="Confirm Farmer Irrigation Approval" maxWidth="max-w-md">
        {approveTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Approve irrigation cycle for <strong>{approveTarget.zoneName}</strong> ({approveTarget.estimatedWaterLiters || 900} L over {approveTarget.suggestedDurationMinutes || 30} minutes)?
            </p>
            <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-lg">{approveTarget.safetyNote}</p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setApproveTarget(null)}>Cancel</Button>
              <Button loading={submitting} onClick={handleApproveCycle}>Approve & Log Cycle</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
