import React, { useState, useEffect } from 'react';
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { Plus, Leaf } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Button, Badge, Modal, DataSourceBadge } from '../components/UI';

export default function SoilMonitoringPage() {
  const toast = useToast();
  const [farms, setFarms] = useState([]);
  const [zones, setZones] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [readings, setReadings] = useState([]);
  const [nutrientData, setNutrientData] = useState({ analyses: [], fertilizerRecords: [] });
  const [readingModal, setReadingModal] = useState(false);
  const [fertModal, setFertModal] = useState(false);

  const [readingForm, setReadingForm] = useState({
    zoneId: '',
    moisture: 50,
    temperature: 25,
    ph: 6.7,
    nitrogen: 75,
    phosphorus: 45,
    potassium: 58,
    notes: '',
  });
  const [fertForm, setFertForm] = useState({
    zone: '',
    fertilizerName: 'NPK 19-19-19',
    type: 'NPK Complex',
    npkRatio: '19-19-19',
    quantityKg: 20,
    applicationMethod: 'Fertigation',
  });

  const loadData = async (farmId) => {
    if (!farmId) return;
    try {
      const [zRes, rRes, nRes] = await Promise.all([
        api.get(`/farms/${farmId}/zones`),
        api.get(`/soil/readings?farmId=${farmId}&limit=40`),
        api.get(`/nutrients/analysis?farmId=${farmId}`),
      ]);
      const zList = zRes.data.data || [];
      setZones(zList);
      setReadings(rRes.data.data || []);
      setNutrientData(nRes.data.data || { analyses: [], fertilizerRecords: [] });
      if (zList.length > 0) {
        setReadingForm((p) => ({ ...p, zoneId: p.zoneId || zList[0]._id }));
        setFertForm((p) => ({ ...p, zone: p.zone || zList[0]._id }));
      }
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
    if (selectedFarmId) loadData(selectedFarmId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFarmId]);

  const handleAddReading = async (e) => {
    e.preventDefault();
    try {
      await api.post('/soil/readings', readingForm);
      toast.success('Manual soil reading recorded & Digital Twin synced');
      setReadingModal(false);
      loadData(selectedFarmId);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleAddFertilizer = async (e) => {
    e.preventDefault();
    try {
      await api.post('/fertilizers', fertForm);
      toast.success('Fertilizer application recorded');
      setFertModal(false);
      loadData(selectedFarmId);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const zoneComparison = zones.map((z) => ({
    name: z.code || z.name,
    moisture: z.twinState?.soilMoisture,
    nitrogen: z.twinState?.nitrogen,
    phosphorus: z.twinState?.phosphorus,
    potassium: z.twinState?.potassium,
  }));

  const historySeries = readings
    .slice(0, 20)
    .reverse()
    .map((r) => ({
      date: new Date(r.recordedAt).toLocaleDateString(),
      moisture: r.moisture,
      temp: r.temperature,
      ph: r.ph,
    }));

  return (
    <div>
      <PageHeader
        title="Soil & Nutrient Monitoring"
        subtitle="Track moisture, temperature, pH, NPK fertility, threshold alerts, and fertilizer applications."
        actions={
          <div className="flex flex-wrap gap-2">
            <select
              value={selectedFarmId}
              onChange={(e) => setSelectedFarmId(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              {farms.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
            </select>
            <Button variant="outline" onClick={() => setFertModal(true)}>
              <Leaf className="w-4 h-4" /> Log Fertilizer
            </Button>
            <Button onClick={() => setReadingModal(true)}>
              <Plus className="w-4 h-4" /> Add Manual Reading
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
        <SectionCard title="Zone-Wise Moisture & NPK Comparison">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneComparison}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="moisture" name="Moisture %" fill="#059669" />
                <Bar dataKey="nitrogen" name="N (ppm)" fill="#166534" />
                <Bar dataKey="phosphorus" name="P (ppm)" fill="#84CC16" />
                <Bar dataKey="potassium" name="K (ppm)" fill="#F59E0B" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard title="Historical Soil Moisture & Temperature">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={historySeries}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="moisture" name="Moisture %" stroke="#059669" strokeWidth={2} />
                <Line type="monotone" dataKey="temp" name="Soil Temp °C" stroke="#F59E0B" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      {/* Nutrient Analysis & Recommendations */}
      <SectionCard title="Zone Nutrient Deficiency Analysis & Recommendations" className="mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {nutrientData.analyses.map((a) => (
            <div key={a.zoneId} className="p-4 rounded-xl border border-slate-200 bg-[#F8FAF7]">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-slate-800">{a.zoneName} ({a.cropType})</h3>
                <Badge variant={a.alerts.length > 0 ? 'warning' : 'success'}>
                  {a.alerts.length > 0 ? `${a.alerts.length} Alert(s)` : 'Balanced'}
                </Badge>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Current N-P-K: <strong>{a.currentNPK.nitrogen}-{a.currentNPK.phosphorus}-{a.currentNPK.potassium}</strong> ppm (Target {a.targetNPK.nitrogen}-{a.targetNPK.phosphorus}-{a.targetNPK.potassium}) • pH <strong>{a.currentNPK.ph}</strong>
              </p>
              {a.alerts.length > 0 && (
                <div className="mt-2 text-xs text-amber-700 font-medium">
                  Deficits: {a.alerts.join(' • ')}
                </div>
              )}
              <ul className="mt-2 text-xs text-slate-600 list-disc pl-4 space-y-0.5">
                {a.suggestions.map((s, idx) => <li key={idx}>{s}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Readings Table & Fertilizer History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SectionCard title="Recent Soil Readings">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-2">Time</th>
                  <th className="py-2 pr-2">Zone</th>
                  <th className="py-2 pr-2">Moist</th>
                  <th className="py-2 pr-2">Temp</th>
                  <th className="py-2 pr-2">pH</th>
                  <th className="py-2">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {readings.slice(0, 12).map((r) => (
                  <tr key={r._id}>
                    <td className="py-2 pr-2 text-slate-500">{new Date(r.recordedAt).toLocaleDateString()}</td>
                    <td className="py-2 pr-2 font-medium text-slate-800">{r.zone?.name || '-'}</td>
                    <td className="py-2 pr-2 font-semibold text-[#059669]">{r.moisture}%</td>
                    <td className="py-2 pr-2">{r.temperature}°C</td>
                    <td className="py-2 pr-2">{r.ph}</td>
                    <td className="py-2"><DataSourceBadge source={r.source} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Fertilizer Application History">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-2">Date</th>
                  <th className="py-2 pr-2">Zone</th>
                  <th className="py-2 pr-2">Fertilizer</th>
                  <th className="py-2 pr-2">Qty</th>
                  <th className="py-2">Method</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {nutrientData.fertilizerRecords.map((f) => (
                  <tr key={f._id}>
                    <td className="py-2 pr-2 text-slate-500">{new Date(f.appliedAt).toLocaleDateString()}</td>
                    <td className="py-2 pr-2 font-medium text-slate-800">{f.zone?.name || '-'}</td>
                    <td className="py-2 pr-2">{f.fertilizerName} ({f.npkRatio})</td>
                    <td className="py-2 pr-2 font-semibold">{f.quantityKg} kg</td>
                    <td className="py-2">{f.applicationMethod}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      {/* Manual Soil Reading Modal */}
      <Modal open={readingModal} onClose={() => setReadingModal(false)} title="Record Manual Soil Reading">
        <form onSubmit={handleAddReading} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Zone</label>
            <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={readingForm.zoneId} onChange={(e) => setReadingForm({ ...readingForm, zoneId: e.target.value })}>
              {zones.map((z) => <option key={z._id} value={z._id}>{z.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Moisture (%)</label>
              <input type="number" step="0.1" required className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg" value={readingForm.moisture} onChange={(e) => setReadingForm({ ...readingForm, moisture: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Soil Temp (°C)</label>
              <input type="number" step="0.1" required className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg" value={readingForm.temperature} onChange={(e) => setReadingForm({ ...readingForm, temperature: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Soil pH</label>
              <input type="number" step="0.1" required className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg" value={readingForm.ph} onChange={(e) => setReadingForm({ ...readingForm, ph: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nitrogen (ppm)</label>
              <input type="number" className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg" value={readingForm.nitrogen} onChange={(e) => setReadingForm({ ...readingForm, nitrogen: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phosphorus</label>
              <input type="number" className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg" value={readingForm.phosphorus} onChange={(e) => setReadingForm({ ...readingForm, phosphorus: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Potassium</label>
              <input type="number" className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg" value={readingForm.potassium} onChange={(e) => setReadingForm({ ...readingForm, potassium: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setReadingModal(false)}>Cancel</Button>
            <Button type="submit">Save & Sync Twin</Button>
          </div>
        </form>
      </Modal>

      {/* Fertilizer Modal */}
      <Modal open={fertModal} onClose={() => setFertModal(false)} title="Log Fertilizer Application">
        <form onSubmit={handleAddFertilizer} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Zone</label>
            <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={fertForm.zone} onChange={(e) => setFertForm({ ...fertForm, zone: e.target.value })}>
              {zones.map((z) => <option key={z._id} value={z._id}>{z.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fertilizer Name</label>
              <input required className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={fertForm.fertilizerName} onChange={(e) => setFertForm({ ...fertForm, fertilizerName: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NPK Ratio</label>
              <input className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={fertForm.npkRatio} onChange={(e) => setFertForm({ ...fertForm, npkRatio: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity (kg)</label>
              <input type="number" step="0.5" min="0.5" required className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={fertForm.quantityKg} onChange={(e) => setFertForm({ ...fertForm, quantityKg: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Method</label>
              <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={fertForm.applicationMethod} onChange={(e) => setFertForm({ ...fertForm, applicationMethod: e.target.value })}>
                {['Broadcast', 'Fertigation', 'Foliar Spray', 'Side Dressing'].map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setFertModal(false)}>Cancel</Button>
            <Button type="submit">Save Record</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
