import React, { useState, useEffect } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { BrainCircuit, Sparkles } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Badge, Button } from '../components/UI';

const PREDICTION_TYPES = [
  { id: 'crop_yield', label: 'Crop Yield Prediction', endpoint: '/ai/yield' },
  { id: 'soil_moisture', label: 'Soil Moisture Prediction', endpoint: '/ai/soil-moisture' },
  { id: 'crop_health', label: 'Crop Health Stress Prediction', endpoint: '/ai/crop-health' },
  { id: 'irrigation_demand', label: 'Irrigation Demand Prediction', endpoint: '/ai/irrigation-demand' },
  { id: 'disease_risk', label: 'Disease Risk Prediction', endpoint: '/ai/disease-risk' },
  { id: 'crop_growth', label: 'Crop Growth & Harvest Timeline', endpoint: '/ai/crop-growth' },
];

export default function PredictionsPage() {
  const toast = useToast();
  const [farms, setFarms] = useState([]);
  const [zones, setZones] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [predictionType, setPredictionType] = useState('crop_yield');
  const [filterType, setFilterType] = useState('');
  const [predictions, setPredictions] = useState([]);
  const [running, setRunning] = useState(false);

  const loadPredictions = async (typeFilter = filterType) => {
    try {
      const q = typeFilter ? `?predictionType=${typeFilter}` : '';
      const res = await api.get(`/ai/predictions${q}`);
      setPredictions(res.data.data || []);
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
    loadPredictions('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedFarmId) return;
    api.get(`/farms/${selectedFarmId}/zones`).then((res) => {
      const zList = res.data.data || [];
      setZones(zList);
      if (zList.length > 0) setSelectedZoneId(zList[0]._id);
    });
  }, [selectedFarmId]);

  const handleRunPrediction = async () => {
    if (!selectedZoneId) {
      toast.warning('Select a farm zone first.');
      return;
    }
    setRunning(true);
    try {
      const cfg = PREDICTION_TYPES.find((p) => p.id === predictionType);
      const res = await api.post(cfg.endpoint, { zoneId: selectedZoneId });
      setPredictions((prev) => [res.data.data, ...prev]);
      toast.success('AI prediction generated and stored in MongoDB');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRunning(false);
    }
  };

  const latest = predictions[0];
  const yieldChartData = predictions
    .filter((p) => p.predictionType === 'crop_yield')
    .slice(0, 8)
    .map((p) => ({
      zone: p.zone?.name || 'Zone',
      estimated: p.predictedResult?.estimatedYieldTons || 0,
      potential: p.predictedResult?.baselinePotentialTons || 0,
    }));

  return (
    <div>
      <PageHeader
        title="AI Prediction Center"
        subtitle="TensorFlow.js neural models, statistical regression, and agronomic rule engines with transparent uncertainty ranges."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <SectionCard title="Run New AI Prediction" subtitle="Select farm, zone, and prediction model">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Farm</label>
              <select
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                value={selectedFarmId}
                onChange={(e) => setSelectedFarmId(e.target.value)}
              >
                {farms.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Zone</label>
              <select
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                value={selectedZoneId}
                onChange={(e) => setSelectedZoneId(e.target.value)}
              >
                {zones.map((z) => <option key={z._id} value={z._id}>{z.name} ({z.cropType})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prediction Model</label>
              <select
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                value={predictionType}
                onChange={(e) => setPredictionType(e.target.value)}
              >
                {PREDICTION_TYPES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </div>
            <Button onClick={handleRunPrediction} loading={running} className="w-full">
              <BrainCircuit className="w-4 h-4" /> Generate Prediction
            </Button>
          </div>
        </SectionCard>

        <SectionCard
          title="Latest Prediction Detail"
          subtitle={latest ? `${latest.farm?.name} • ${latest.zone?.name}` : 'Run a prediction to view breakdown'}
          action={latest && <Badge variant="success">{latest.modelType}</Badge>}
          className="lg:col-span-2"
        >
          {!latest ? (
            <p className="text-sm text-slate-500 py-8 text-center">No predictions available yet.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAF7] p-3 rounded-xl border border-slate-200/80">
                <div>
                  <p className="text-xs uppercase font-semibold text-slate-500">{latest.predictionType.replace(/_/g, ' ')}</p>
                  <p className="text-sm font-bold text-[#166534] mt-0.5">{latest.algorithmUsed}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Uncertainty / Confidence Range</p>
                  <p className="text-xs font-semibold text-slate-800">{latest.confidenceOrRange}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(latest.predictedResult || {}).map(([k, v]) => (
                  <div key={k} className="p-3 rounded-lg border border-slate-200 bg-white">
                    <p className="text-[11px] text-slate-500 capitalize">{k.replace(/([A-Z])/g, ' $1')}</p>
                    <p className="text-base font-bold text-slate-800 mt-0.5 truncate">
                      {typeof v === 'string' && v.includes('T') && v.length > 15 ? new Date(v).toLocaleDateString() : String(v)}
                    </p>
                  </div>
                ))}
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#059669]" /> Key Agronomic Drivers
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(latest.importantFactors || []).map((f, idx) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-emerald-50/50 border border-emerald-100 text-xs">
                      <p className="font-semibold text-slate-800">{f.factor}</p>
                      <p className="text-[#166534] font-medium">{f.impact}</p>
                      <p className="text-slate-600 mt-0.5">{f.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      {yieldChartData.length > 0 && (
        <SectionCard title="Yield Predictions vs Baseline Potential (Tons)" className="mb-6">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yieldChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="zone" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="estimated" name="Predicted Yield (t)" fill="#166534" radius={[4, 4, 0, 0]} />
                <Bar dataKey="potential" name="Baseline Potential (t)" fill="#84CC16" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      )}

      <SectionCard
        title="Prediction History"
        action={
          <select
            value={filterType}
            onChange={(e) => {
              setFilterType(e.target.value);
              loadPredictions(e.target.value);
            }}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Prediction Types</option>
            {PREDICTION_TYPES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Date</th>
                <th className="py-2.5 pr-3">Farm / Zone</th>
                <th className="py-2.5 pr-3">Type</th>
                <th className="py-2.5 pr-3">Engine</th>
                <th className="py-2.5 pr-3">Predicted Result</th>
                <th className="py-2.5">Expert Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {predictions.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 text-slate-500">{new Date(p.createdAt).toLocaleDateString()}</td>
                  <td className="py-2.5 pr-3 font-medium text-slate-800">{p.farm?.name} / {p.zone?.name}</td>
                  <td className="py-2.5 pr-3 capitalize">{p.predictionType.replace(/_/g, ' ')}</td>
                  <td className="py-2.5 pr-3"><Badge variant="info">{p.modelType}</Badge></td>
                  <td className="py-2.5 pr-3 text-slate-700 max-w-xs truncate">{JSON.stringify(p.predictedResult)}</td>
                  <td className="py-2.5">
                    <Badge variant={p.expertReviewStatus === 'approved' ? 'success' : p.expertReviewStatus === 'rejected' ? 'danger' : 'neutral'}>
                      {p.expertReviewStatus}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
