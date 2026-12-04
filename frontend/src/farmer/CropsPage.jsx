import React, { useState, useEffect } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { Plus, Sprout, ClipboardList } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Button, Badge, Modal } from '../components/UI';

const STAGES = [
  'Germination',
  'Seedling',
  'Vegetative growth',
  'Flowering',
  'Fruit or grain development',
  'Harvesting',
];

export default function CropsPage() {
  const toast = useToast();
  const [crops, setCrops] = useState([]);
  const [varieties, setVarieties] = useState([]);
  const [zones, setZones] = useState([]);
  const [selectedCropDetail, setSelectedCropDetail] = useState(null);
  const [cropModal, setCropModal] = useState(false);
  const [activityModal, setActivityModal] = useState(false);

  const [cropForm, setCropForm] = useState({
    zone: '',
    variety: '',
    name: '',
    plantingDate: new Date().toISOString().slice(0, 10),
    growthStage: 'Germination',
    notes: '',
  });
  const [activityForm, setActivityForm] = useState({
    activityType: 'Scouting',
    description: '',
    quantity: '',
  });

  const loadAll = async () => {
    try {
      const [cRes, vRes, fRes] = await Promise.all([api.get('/crops'), api.get('/crop-varieties'), api.get('/farms')]);
      const cList = cRes.data.data || [];
      setCrops(cList);
      setVarieties(vRes.data.data || []);
      const fList = fRes.data.data || [];
      const zPromises = fList.map((f) => api.get(`/farms/${f._id}/zones`));
      const zResults = await Promise.all(zPromises);
      const allZones = zResults.flatMap((r) => r.data.data || []);
      setZones(allZones);
      if (allZones.length > 0 && !cropForm.zone) {
        setCropForm((p) => ({ ...p, zone: allZones[0]._id }));
      }
      if (cList.length > 0 && !selectedCropDetail) {
        loadDetail(cList[0]._id);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const loadDetail = async (id) => {
    try {
      const res = await api.get(`/crops/${id}`);
      setSelectedCropDetail(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRegisterCrop = async (e) => {
    e.preventDefault();
    try {
      const selectedVar = varieties.find((v) => v._id === cropForm.variety);
      await api.post('/crops', {
        ...cropForm,
        name: cropForm.name || selectedVar?.name || 'Crop',
      });
      toast.success('Crop registered and assigned to zone');
      setCropModal(false);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleStageUpdate = async (cropId, growthStage) => {
    try {
      await api.put(`/crops/${cropId}`, { growthStage });
      toast.success(`Growth stage updated to ${growthStage}`);
      loadAll();
      loadDetail(cropId);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleAddActivity = async (e) => {
    e.preventDefault();
    if (!selectedCropDetail?.crop?._id) return;
    try {
      await api.post(`/crops/${selectedCropDetail.crop._id}/activities`, activityForm);
      toast.success('Agricultural activity logged');
      setActivityModal(false);
      setActivityForm({ activityType: 'Scouting', description: '', quantity: '' });
      loadDetail(selectedCropDetail.crop._id);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Crop Lifecycle & Health Management"
        subtitle="Manage registered crops, track the 6 phenological growth stages, and record field activities."
        actions={
          <Button onClick={() => setCropModal(true)}>
            <Plus className="w-4 h-4" /> Register Crop
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Crops List */}
        <div className="space-y-3">
          {crops.map((c) => {
            const stageIdx = Math.max(0, STAGES.indexOf(c.growthStage));
            const pct = Math.round(((stageIdx + 1) / STAGES.length) * 100);
            return (
              <div
                key={c._id}
                onClick={() => loadDetail(c._id)}
                className={`bg-white rounded-xl border p-4 cursor-pointer shadow-card transition-all ${
                  selectedCropDetail?.crop?._id === c._id ? 'border-[#166534] ring-2 ring-emerald-500/20' : 'border-slate-200 hover:border-emerald-300'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <Sprout className="w-4 h-4 text-[#059669]" /> {c.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">{c.farm?.name} • {c.zone?.name}</p>
                  </div>
                  <Badge variant={c.healthScore >= 75 ? 'success' : c.healthScore >= 60 ? 'warning' : 'danger'}>
                    {c.healthScore}/100
                  </Badge>
                </div>
                <div className="mt-3">
                  <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                    <span>{c.growthStage}</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#059669] rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Crop Detail & History */}
        <div className="lg:col-span-2">
          {selectedCropDetail ? (
            <SectionCard
              title={`${selectedCropDetail.crop.name} (${selectedCropDetail.crop.varietyName})`}
              subtitle={`Planted: ${new Date(selectedCropDetail.crop.plantingDate).toLocaleDateString()} • Expected Harvest: ${
                selectedCropDetail.crop.expectedHarvestDate
                  ? new Date(selectedCropDetail.crop.expectedHarvestDate).toLocaleDateString()
                  : 'N/A'
              }`}
              action={
                <Button size="sm" variant="outline" onClick={() => setActivityModal(true)}>
                  <ClipboardList className="w-4 h-4" /> Log Activity
                </Button>
              }
            >
              {/* Growth Stage Stepper */}
              <div className="mb-5">
                <p className="text-xs font-semibold text-slate-700 mb-2">Update Growth Stage</p>
                <div className="flex flex-wrap gap-1.5">
                  {STAGES.map((st) => (
                    <button
                      key={st}
                      onClick={() => handleStageUpdate(selectedCropDetail.crop._id, st)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                        selectedCropDetail.crop.growthStage === st
                          ? 'bg-[#166534] text-white border-[#166534]'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Health Trend Chart */}
              <div className="h-52 mb-5">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={(selectedCropDetail.healthHistory || [])
                      .slice()
                      .reverse()
                      .map((h) => ({ date: new Date(h.recordedAt).toLocaleDateString(), score: h.healthScore, ndvi: Math.round((h.ndviEstimate || 0.6) * 100) }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="score" name="Health Score" stroke="#166534" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="ndvi" name="NDVI x100" stroke="#84CC16" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Activity Timeline */}
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">Crop Activity Log</h4>
              <div className="space-y-2">
                {selectedCropDetail.activities.length === 0 ? (
                  <p className="text-xs text-slate-400">No activities logged yet.</p>
                ) : (
                  selectedCropDetail.activities.map((a) => (
                    <div key={a._id} className="p-3 rounded-lg bg-[#F8FAF7] border border-slate-200/70 flex justify-between text-xs">
                      <div>
                        <span className="font-semibold text-[#166534]">{a.activityType}:</span>{' '}
                        <span className="text-slate-700">{a.description}</span>
                        {a.quantity && <span className="ml-2 text-slate-500">({a.quantity})</span>}
                      </div>
                      <span className="text-slate-400 shrink-0 ml-2">{new Date(a.activityDate).toLocaleDateString()}</span>
                    </div>
                  ))
                )}
              </div>
            </SectionCard>
          ) : (
            <SectionCard title="Crop Details">
              <p className="text-sm text-slate-500 py-8 text-center">Select a crop to view lifecycle details.</p>
            </SectionCard>
          )}
        </div>
      </div>

      <Modal open={cropModal} onClose={() => setCropModal(false)} title="Register Crop to Zone">
        <form onSubmit={handleRegisterCrop} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Zone</label>
            <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={cropForm.zone} onChange={(e) => setCropForm({ ...cropForm, zone: e.target.value })}>
              {zones.map((z) => <option key={z._id} value={z._id}>{z.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Crop Variety</label>
            <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={cropForm.variety} onChange={(e) => setCropForm({ ...cropForm, variety: e.target.value })}>
              <option value="">Custom / Other</option>
              {varieties.map((v) => <option key={v._id} value={v._id}>{v.name} ({v.varietyCode})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Crop Name</label>
              <input className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" placeholder="Auto from variety if blank" value={cropForm.name} onChange={(e) => setCropForm({ ...cropForm, name: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Planting Date</label>
              <input type="date" required className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={cropForm.plantingDate} onChange={(e) => setCropForm({ ...cropForm, plantingDate: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Growth Stage</label>
            <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={cropForm.growthStage} onChange={(e) => setCropForm({ ...cropForm, growthStage: e.target.value })}>
              {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCropModal(false)}>Cancel</Button>
            <Button type="submit">Register Crop</Button>
          </div>
        </form>
      </Modal>

      <Modal open={activityModal} onClose={() => setActivityModal(false)} title="Log Agricultural Activity">
        <form onSubmit={handleAddActivity} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Activity Type</label>
            <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={activityForm.activityType} onChange={(e) => setActivityForm({ ...activityForm, activityType: e.target.value })}>
              {['Planting', 'Irrigation', 'Fertilization', 'Weeding', 'Pest Control', 'Pruning', 'Scouting', 'Harvesting'].map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea required rows="2" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={activityForm.description} onChange={(e) => setActivityForm({ ...activityForm, description: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity / Notes</label>
            <input className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" placeholder="e.g., 15 kg" value={activityForm.quantity} onChange={(e) => setActivityForm({ ...activityForm, quantity: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setActivityModal(false)}>Cancel</Button>
            <Button type="submit">Log Activity</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
