import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Trash2, Edit2, Layers, MapPin, Tractor } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import FarmMap from '../components/FarmMap';
import {
  PageHeader,
  SectionCard,
  Button,
  Badge,
  Modal,
  ConfirmDialog,
  EmptyState,
  DataSourceBadge,
} from '../components/UI';

const SOIL_TYPES = ['Loamy', 'Clay', 'Sandy', 'Black Cotton', 'Alluvial', 'Red Loam', 'Silty'];
const IRRIGATION_METHODS = ['Drip', 'Sprinkler', 'Flood', 'Furrow', 'Pivot', 'Rainfed'];
const GROWTH_STAGES = [
  'Germination',
  'Seedling',
  'Vegetative growth',
  'Flowering',
  'Fruit or grain development',
  'Harvesting',
];

export default function FarmsPage() {
  const toast = useToast();
  const [farms, setFarms] = useState([]);
  const [selectedFarm, setSelectedFarm] = useState(null);
  const [zones, setZones] = useState([]);
  const [search, setSearch] = useState('');
  const [soilFilter, setSoilFilter] = useState('');

  const [farmModalOpen, setFarmModalOpen] = useState(false);
  const [editingFarm, setEditingFarm] = useState(null);
  const [farmForm, setFarmForm] = useState({
    name: '',
    location: '',
    totalArea: '',
    soilType: 'Loamy',
    irrigationMethod: 'Drip',
    lat: 22.3039,
    lng: 70.8022,
    description: '',
    imageFile: null,
  });

  const [zoneModalOpen, setZoneModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState(null);
  const [zoneForm, setZoneForm] = useState({
    name: '',
    area: '',
    cropType: 'Cotton',
    soilType: 'Loamy',
    growthStage: 'Seedling',
    soilMoisture: 52,
  });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchFarms = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (soilFilter) params.append('soilType', soilFilter);
      const res = await api.get(`/farms?${params.toString()}`);
      const list = res.data.data || [];
      setFarms(list);
      if (list.length > 0 && !selectedFarm) {
        setSelectedFarm(list[0]);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }, [search, soilFilter, selectedFarm, toast]);

  useEffect(() => {
    fetchFarms();
  }, [fetchFarms]);

  const fetchZones = async (farmId) => {
    if (!farmId) return;
    try {
      const res = await api.get(`/farms/${farmId}/zones`);
      setZones(res.data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    if (selectedFarm?._id) fetchZones(selectedFarm._id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFarm?._id]);

  const openCreateFarm = () => {
    setEditingFarm(null);
    setFarmForm({
      name: '',
      location: '',
      totalArea: '',
      soilType: 'Loamy',
      irrigationMethod: 'Drip',
      lat: 22.3,
      lng: 70.8,
      description: '',
      imageFile: null,
    });
    setFarmModalOpen(true);
  };

  const openEditFarm = (f) => {
    setEditingFarm(f);
    setFarmForm({
      name: f.name,
      location: f.location,
      totalArea: f.totalArea,
      soilType: f.soilType,
      irrigationMethod: f.irrigationMethod,
      lat: f.coordinates?.lat || 22.3,
      lng: f.coordinates?.lng || 70.8,
      description: f.description || '',
      imageFile: null,
    });
    setFarmModalOpen(true);
  };

  const handleSaveFarm = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', farmForm.name);
      fd.append('location', farmForm.location);
      fd.append('totalArea', farmForm.totalArea);
      fd.append('soilType', farmForm.soilType);
      fd.append('irrigationMethod', farmForm.irrigationMethod);
      fd.append('lat', farmForm.lat);
      fd.append('lng', farmForm.lng);
      fd.append('description', farmForm.description);
      if (farmForm.imageFile) fd.append('image', farmForm.imageFile);

      if (editingFarm) {
        const res = await api.put(`/farms/${editingFarm._id}`, fd);
        toast.success('Farm updated');
        setSelectedFarm(res.data.data);
      } else {
        const res = await api.post('/farms', fd);
        toast.success('Farm created');
        setSelectedFarm(res.data.data);
      }
      setFarmModalOpen(false);
      fetchFarms();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveZone = async (e) => {
    e.preventDefault();
    if (!selectedFarm) return;
    setSaving(true);
    try {
      if (editingZone) {
        await api.put(`/farms/zones/${editingZone._id}`, zoneForm);
        toast.success('Zone updated');
      } else {
        await api.post(`/farms/${selectedFarm._id}/zones`, zoneForm);
        toast.success('Zone created');
      }
      setZoneModalOpen(false);
      fetchZones(selectedFarm._id);
      fetchFarms();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      if (deleteTarget.type === 'farm') {
        await api.delete(`/farms/${deleteTarget.id}`);
        toast.success('Farm deleted');
        if (selectedFarm?._id === deleteTarget.id) setSelectedFarm(null);
        fetchFarms();
      } else {
        await api.delete(`/farms/zones/${deleteTarget.id}`);
        toast.success('Zone deleted');
        fetchZones(selectedFarm._id);
      }
      setDeleteTarget(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Farm & Zone Management"
        subtitle="Create farms, upload imagery, map coordinates, and divide each farm into Digital Twin crop zones."
        actions={
          <Button onClick={openCreateFarm}>
            <Plus className="w-4 h-4" /> Add Farm
          </Button>
        }
      />

      {/* Search & Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 mb-5 flex flex-wrap gap-3 items-center shadow-card">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search farms by name or location..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={soilFilter}
          onChange={(e) => setSoilFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Soil Types</option>
          {SOIL_TYPES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {farms.length === 0 ? (
        <EmptyState
          icon={Tractor}
          title="No farms registered"
          description="Add your first agricultural property to generate its 3D Digital Twin and zones."
          action={<Button onClick={openCreateFarm}><Plus className="w-4 h-4" /> Add First Farm</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Farms List + Map */}
          <div className="space-y-4">
            {farms.map((f) => (
              <div
                key={f._id}
                onClick={() => setSelectedFarm(f)}
                className={`bg-white rounded-xl border p-4 cursor-pointer transition-all shadow-card ${
                  selectedFarm?._id === f._id ? 'border-[#166534] ring-2 ring-emerald-500/20' : 'border-slate-200 hover:border-emerald-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-slate-800">{f.name}</h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5" /> {f.location}
                    </p>
                  </div>
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => openEditFarm(f)} className="p-1.5 text-slate-500 hover:text-[#166534] rounded-md hover:bg-slate-100">
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => setDeleteTarget({ type: 'farm', id: f._id, name: f.name })} className="p-1.5 text-slate-500 hover:text-red-600 rounded-md hover:bg-red-50">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {f.imageUrl && (
                  <img src={f.imageUrl} alt={f.name} className="w-full h-28 object-cover rounded-lg mt-3 border border-slate-100" />
                )}
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <Badge variant="success">{f.totalArea} {f.areaUnit}</Badge>
                  <Badge variant="neutral">{f.soilType}</Badge>
                  <Badge variant="info">{f.irrigationMethod}</Badge>
                  <Badge variant="neutral">{f.zoneCount ?? 0} zones</Badge>
                </div>
              </div>
            ))}

            <SectionCard title="Geographical Map">
              <FarmMap farms={farms} height="220px" onSelectFarm={setSelectedFarm} />
            </SectionCard>
          </div>

          {/* Selected Farm Zones */}
          <div className="lg:col-span-2">
            {selectedFarm && (
              <SectionCard
                title={`${selectedFarm.name} – Agricultural Zones`}
                subtitle={`${selectedFarm.description || selectedFarm.location} • Water Tank: ${selectedFarm.waterTankLevelPct}%`}
                action={
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingZone(null);
                      setZoneForm({
                        name: `Zone ${String.fromCharCode(65 + zones.length)} – `,
                        area: 4,
                        cropType: 'Cotton',
                        soilType: selectedFarm.soilType,
                        growthStage: 'Seedling',
                        soilMoisture: 52,
                      });
                      setZoneModalOpen(true);
                    }}
                  >
                    <Plus className="w-4 h-4" /> Add Zone
                  </Button>
                }
              >
                {zones.length === 0 ? (
                  <EmptyState
                    icon={Layers}
                    title="No zones created in this farm"
                    description="Divide this farm into crop-specific zones (e.g., Zone A – Cotton, Zone B – Wheat)."
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {zones.map((z) => (
                      <div key={z._id} className="p-4 rounded-xl border border-slate-200 bg-[#F8FAF7]">
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-semibold text-slate-800">{z.name}</h4>
                            <p className="text-xs text-slate-500">{z.cropType} • {z.area} acres • {z.soilType}</p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => {
                                setEditingZone(z);
                                setZoneForm({
                                  name: z.name,
                                  area: z.area,
                                  cropType: z.cropType,
                                  soilType: z.soilType,
                                  growthStage: z.growthStage,
                                });
                                setZoneModalOpen(true);
                              }}
                              className="p-1 text-slate-500 hover:text-[#166534]"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget({ type: 'zone', id: z._id, name: z.name })}
                              className="p-1 text-slate-500 hover:text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 mt-3 text-xs bg-white p-2.5 rounded-lg border border-slate-100">
                          <div>
                            <p className="text-slate-400">Moisture</p>
                            <p className="font-bold text-[#059669]">{z.twinState?.soilMoisture}%</p>
                          </div>
                          <div>
                            <p className="text-slate-400">Health</p>
                            <p className="font-bold text-[#166534]">{z.twinState?.cropHealthScore}/100</p>
                          </div>
                          <div>
                            <p className="text-slate-400">pH</p>
                            <p className="font-bold text-slate-700">{z.twinState?.soilPH}</p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between mt-3">
                          <span className="text-[11px] text-slate-500">Stage: <strong>{z.growthStage}</strong></span>
                          <DataSourceBadge source={z.twinState?.dataSource} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>
            )}
          </div>
        </div>
      )}

      {/* Farm Modal */}
      <Modal open={farmModalOpen} onClose={() => setFarmModalOpen(false)} title={editingFarm ? 'Edit Farm' : 'Add New Farm'}>
        <form onSubmit={handleSaveFarm} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Farm Name</label>
            <input required className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={farmForm.name} onChange={(e) => setFarmForm({ ...farmForm, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
              <input required className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={farmForm.location} onChange={(e) => setFarmForm({ ...farmForm, location: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Area (acres)</label>
              <input type="number" step="0.1" min="0.1" required className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={farmForm.totalArea} onChange={(e) => setFarmForm({ ...farmForm, totalArea: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Soil Type</label>
              <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={farmForm.soilType} onChange={(e) => setFarmForm({ ...farmForm, soilType: e.target.value })}>
                {SOIL_TYPES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Irrigation Method</label>
              <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={farmForm.irrigationMethod} onChange={(e) => setFarmForm({ ...farmForm, irrigationMethod: e.target.value })}>
                {IRRIGATION_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Latitude</label>
              <input type="number" step="0.0001" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={farmForm.lat} onChange={(e) => setFarmForm({ ...farmForm, lat: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Longitude</label>
              <input type="number" step="0.0001" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={farmForm.lng} onChange={(e) => setFarmForm({ ...farmForm, lng: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea rows="2" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={farmForm.description} onChange={(e) => setFarmForm({ ...farmForm, description: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Farm Image (Optional)</label>
            <input type="file" accept="image/*" onChange={(e) => setFarmForm({ ...farmForm, imageFile: e.target.files?.[0] || null })} className="text-xs" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setFarmModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editingFarm ? 'Save Changes' : 'Create Farm'}</Button>
          </div>
        </form>
      </Modal>

      {/* Zone Modal */}
      <Modal open={zoneModalOpen} onClose={() => setZoneModalOpen(false)} title={editingZone ? 'Edit Farm Zone' : 'Add Farm Zone'}>
        <form onSubmit={handleSaveZone} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Zone Name</label>
            <input required className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={zoneForm.name} onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Land Area (acres)</label>
              <input type="number" step="0.1" min="0.1" required className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={zoneForm.area} onChange={(e) => setZoneForm({ ...zoneForm, area: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Crop Type</label>
              <input required className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={zoneForm.cropType} onChange={(e) => setZoneForm({ ...zoneForm, cropType: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Soil Type</label>
              <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={zoneForm.soilType} onChange={(e) => setZoneForm({ ...zoneForm, soilType: e.target.value })}>
                {SOIL_TYPES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Growth Stage</label>
              <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={zoneForm.growthStage} onChange={(e) => setZoneForm({ ...zoneForm, growthStage: e.target.value })}>
                {GROWTH_STAGES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setZoneModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editingZone ? 'Save Zone' : 'Create Zone'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={saving}
        title={`Delete ${deleteTarget?.type === 'farm' ? 'Farm' : 'Zone'}`}
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action archives the record.`}
      />
    </div>
  );
}
