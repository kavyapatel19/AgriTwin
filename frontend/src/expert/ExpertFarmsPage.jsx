import React, { useState, useEffect } from 'react';
import { MapPin, Send } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Badge, Button, Modal } from '../components/UI';

export default function ExpertFarmsPage() {
  const toast = useToast();
  const [data, setData] = useState({ farms: [], zones: [] });
  const [adviceModal, setAdviceModal] = useState(null);
  const [adviceForm, setAdviceForm] = useState({ zoneId: '', title: '', description: '', reasoning: '', category: 'General', priority: 'medium' });

  useEffect(() => {
    api.get('/expert/assigned-farms').then((res) => setData(res.data.data || { farms: [], zones: [] })).catch((e) => toast.error(getErrorMessage(e)));
  }, [toast]);

  const handleSendAdvice = async (e) => {
    e.preventDefault();
    try {
      await api.post('/expert/recommendations', { farmId: adviceModal._id, ...adviceForm });
      toast.success('Agronomic recommendation sent to farmer');
      setAdviceModal(null);
      setAdviceForm({ zoneId: '', title: '', description: '', reasoning: '', category: 'General', priority: 'medium' });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader title="Assigned Farms & Telemetry" subtitle="Inspect farmer details, soil chemistry, and crop health across authorized farms." />
      <div className="space-y-6">
        {data.farms.map((farm) => {
          const fZones = data.zones.filter((z) => String(z.farm) === String(farm._id));
          return (
            <SectionCard
              key={farm._id}
              title={farm.name}
              subtitle={`Owner: ${farm.owner?.name} (${farm.owner?.email}) • ${farm.location} • ${farm.totalArea} ${farm.areaUnit}`}
              action={
                <Button size="sm" onClick={() => setAdviceModal(farm)}>
                  <Send className="w-3.5 h-3.5" /> Send Recommendation
                </Button>
              }
            >
              <p className="text-xs text-slate-600 mb-3 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#059669]" /> Soil: <strong>{farm.soilType}</strong> • Irrigation: <strong>{farm.irrigationMethod}</strong>
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {fZones.map((z) => (
                  <div key={z._id} className="p-3 rounded-xl border border-slate-200 bg-[#F8FAF7] text-xs">
                    <div className="flex justify-between font-semibold text-slate-800">
                      <span>{z.name}</span>
                      <Badge variant={z.twinState?.riskLevel === 'high' ? 'danger' : z.twinState?.riskLevel === 'moderate' ? 'warning' : 'success'}>
                        {z.twinState?.riskLevel}
                      </Badge>
                    </div>
                    <p className="text-slate-500 mt-0.5">{z.cropType} • {z.growthStage}</p>
                    <div className="mt-2 grid grid-cols-2 gap-1 text-[11px] text-slate-700">
                      <span>Moisture: <strong>{z.twinState?.soilMoisture}%</strong></span>
                      <span>Health: <strong>{z.twinState?.cropHealthScore}/100</strong></span>
                      <span>pH: <strong>{z.twinState?.soilPH}</strong></span>
                      <span>NPK: <strong>{z.twinState?.nitrogen}-{z.twinState?.phosphorus}-{z.twinState?.potassium}</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>
          );
        })}
      </div>

      <Modal open={Boolean(adviceModal)} onClose={() => setAdviceModal(null)} title={`Advise Farmer – ${adviceModal?.name || ''}`}>
        <form onSubmit={handleSendAdvice} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Recommendation Title</label>
            <input required className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={adviceForm.title} onChange={(e) => setAdviceForm({ ...adviceForm, title: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={adviceForm.category} onChange={(e) => setAdviceForm({ ...adviceForm, category: e.target.value })}>
                {['General', 'Irrigation', 'Fertilization', 'Soil Health', 'Crop Protection', 'Weather Adaptation'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
              <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={adviceForm.priority} onChange={(e) => setAdviceForm({ ...adviceForm, priority: e.target.value })}>
                {['low', 'medium', 'high', 'critical'].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Guidance & Action Plan</label>
            <textarea required rows="3" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={adviceForm.description} onChange={(e) => setAdviceForm({ ...adviceForm, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAdviceModal(null)}>Cancel</Button>
            <Button type="submit">Publish Advice</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
