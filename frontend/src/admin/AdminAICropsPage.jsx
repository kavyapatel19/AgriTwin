import React, { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Badge, Button, Modal } from '../components/UI';

export default function AdminAICropsPage() {
  const toast = useToast();
  const [modelsData, setModelsData] = useState({ models: [], recentPredictions: [] });
  const [varieties, setVarieties] = useState([]);
  const [varietyModal, setVarietyModal] = useState(false);
  const [vForm, setVForm] = useState({
    name: '',
    category: 'Cereal',
    varietyCode: '',
    growthDurationDays: 120,
    baselineYieldTonsPerAcre: 2.5,
  });

  const loadAll = async () => {
    try {
      const [mRes, sRes] = await Promise.all([api.get('/admin/models'), api.get('/admin/settings')]);
      setModelsData(mRes.data.data || { models: [], recentPredictions: [] });
      setVarieties(sRes.data.data?.varieties || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveVariety = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/varieties', vForm);
      toast.success('Crop variety added');
      setVarietyModal(false);
      setVForm({ name: '', category: 'Cereal', varietyCode: '', growthDurationDays: 120, baselineYieldTonsPerAcre: 2.5 });
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Crop Varieties & AI Model Management"
        subtitle="Configure supported crop varieties, model versions, and review AI prediction audit history."
        actions={<Button onClick={() => setVarietyModal(true)}><Plus className="w-4 h-4" /> Add Crop Variety</Button>}
      />

      <SectionCard title="Configured AI / ML Models" className="mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {modelsData.models.map((m, idx) => (
            <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-[#F8FAF7] text-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-800">{m.name}</h3>
                <Badge variant={m.status === 'active' ? 'success' : 'warning'}>{m.status}</Badge>
              </div>
              <p className="text-slate-500 mt-1">Version: {m.version} • {m.engine}</p>
              <p className="text-slate-600 mt-2">{m.notes}</p>
              {m.validatedMetrics && (
                <div className="mt-2 p-2 rounded bg-white border border-slate-100">
                  <p className="font-semibold text-[#166534]">{m.validatedMetrics.metricName}:</p>
                  <p className="text-slate-700">{m.validatedMetrics.metricValue}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="Crop Varieties Catalog">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-2">Crop</th>
                  <th className="py-2 pr-2">Category</th>
                  <th className="py-2 pr-2">Cycle</th>
                  <th className="py-2">Baseline Yield</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {varieties.map((v) => (
                  <tr key={v._id}>
                    <td className="py-2 pr-2 font-semibold text-slate-800">{v.name} ({v.varietyCode})</td>
                    <td className="py-2 pr-2">{v.category}</td>
                    <td className="py-2 pr-2">{v.growthDurationDays} days</td>
                    <td className="py-2">{v.baselineYieldTonsPerAcre} t/ac</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Recent AI Predictions Across Platform">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-2">Date</th>
                  <th className="py-2 pr-2">Farm / Zone</th>
                  <th className="py-2 pr-2">Type</th>
                  <th className="py-2">Model</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {modelsData.recentPredictions.map((p) => (
                  <tr key={p._id}>
                    <td className="py-2 pr-2 text-slate-500">{new Date(p.createdAt).toLocaleDateString()}</td>
                    <td className="py-2 pr-2">{p.farm?.name} / {p.zone?.name}</td>
                    <td className="py-2 pr-2 capitalize">{p.predictionType.replace(/_/g, ' ')}</td>
                    <td className="py-2"><Badge variant="info">{p.modelType}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      <Modal open={varietyModal} onClose={() => setVarietyModal(false)} title="Add Crop Variety">
        <form onSubmit={handleSaveVariety} className="space-y-3">
          <input required placeholder="Crop Name (e.g., Rice)" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={vForm.name} onChange={(e) => setVForm({ ...vForm, name: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Category (e.g., Cereal)" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={vForm.category} onChange={(e) => setVForm({ ...vForm, category: e.target.value })} />
            <input placeholder="Variety Code" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={vForm.varietyCode} onChange={(e) => setVForm({ ...vForm, varietyCode: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input type="number" placeholder="Duration (days)" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={vForm.growthDurationDays} onChange={(e) => setVForm({ ...vForm, growthDurationDays: Number(e.target.value) })} />
            <input type="number" step="0.1" placeholder="Baseline Yield (t/ac)" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={vForm.baselineYieldTonsPerAcre} onChange={(e) => setVForm({ ...vForm, baselineYieldTonsPerAcre: Number(e.target.value) })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setVarietyModal(false)}>Cancel</Button>
            <Button type="submit">Save Variety</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
