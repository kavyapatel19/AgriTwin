import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Camera, Play, Pause, Activity, Droplets, Thermometer, ShieldAlert, Sparkles } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import FarmTwinScene, { TWIN_MODES } from './FarmTwinScene';
import { PageHeader, SectionCard, Badge, Button, DataSourceBadge, SkeletonGrid } from '../components/UI';

const LEGEND_BY_MODE = {
  normal: [
    { color: 'bg-[#15803D]', label: 'Healthy Canopy' },
    { color: 'bg-[#65A30D]', label: 'Moderate Vigor' },
    { color: 'bg-[#A16207]', label: 'Stressed Foliage' },
  ],
  moisture: [
    { color: 'bg-[#059669]', label: 'Optimal (44–72%)' },
    { color: 'bg-[#F59E0B]', label: 'Moderate Deficit (28–43%)' },
    { color: 'bg-[#DC2626]', label: 'Critical Dry (<28%)' },
    { color: 'bg-[#2563EB]', label: 'High / Saturated (>72%)' },
  ],
  health: [
    { color: 'bg-[#166534]', label: 'Healthy (≥78)' },
    { color: 'bg-[#F59E0B]', label: 'Moderate Stress (62–77)' },
    { color: 'bg-[#DC2626]', label: 'Critical Stress (<62)' },
  ],
  temperature: [
    { color: 'bg-[#0D9488]', label: 'Cool (<28°C)' },
    { color: 'bg-[#F59E0B]', label: 'Warm (28–33°C)' },
    { color: 'bg-[#DC2626]', label: 'Heat Stress (≥34°C)' },
  ],
  irrigation: [
    { color: 'bg-[#2563EB]', label: 'Valve Open / Irrigating' },
    { color: 'bg-[#F59E0B]', label: 'Moisture Below Target' },
    { color: 'bg-[#059669]', label: 'Adequate Moisture' },
  ],
  risk: [
    { color: 'bg-[#16A34A]', label: 'Low Risk' },
    { color: 'bg-[#F59E0B]', label: 'Moderate Risk' },
    { color: 'bg-[#DC2626]', label: 'High Risk' },
  ],
};

export default function DigitalTwinPage() {
  const { socket, joinFarm, leaveFarm } = useSocket();
  const toast = useToast();

  const [farms, setFarms] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [farmDetail, setFarmDetail] = useState(null);
  const [zones, setZones] = useState([]);
  const [sensors, setSensors] = useState([]);
  const [selectedZone, setSelectedZone] = useState(null);
  const [zonePredictions, setZonePredictions] = useState([]);
  const [zoneRecommendations, setZoneRecommendations] = useState([]);
  const [mode, setMode] = useState('normal');
  const [cameraPreset, setCameraPreset] = useState('isometric');
  const [simStatus, setSimStatus] = useState({ running: false, intervalSec: 8 });
  const [loading, setLoading] = useState(true);

  const loadFarmTwin = useCallback(async (farmId) => {
    if (!farmId) return;
    try {
      const [detailRes, sensorsRes, predRes, recRes] = await Promise.all([
        api.get(`/farms/${farmId}`),
        api.get(`/sensors?farmId=${farmId}`),
        api.get(`/ai/predictions?farmId=${farmId}`),
        api.get(`/recommendations?farmId=${farmId}`),
      ]);
      const data = detailRes.data.data;
      setFarmDetail(data.farm);
      setZones(data.zones || []);
      setSensors(sensorsRes.data.data.sensors || []);
      setSimStatus(sensorsRes.data.data.simulatorStatus || { running: false });
      setZonePredictions(predRes.data.data || []);
      setZoneRecommendations(recRes.data.data || []);

      setSelectedZone((prev) => {
        const list = data.zones || [];
        if (prev) {
          const updated = list.find((z) => z._id === prev._id);
          if (updated) return updated;
        }
        return list[0] || null;
      });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    api.get('/farms').then((res) => {
      const list = res.data.data || [];
      setFarms(list);
      if (list.length > 0) {
        setSelectedFarmId(list[0]._id);
      } else {
        setLoading(false);
      }
    }).catch((err) => {
      toast.error(getErrorMessage(err));
      setLoading(false);
    });
  }, [toast]);

  useEffect(() => {
    if (!selectedFarmId) return;
    loadFarmTwin(selectedFarmId);
    joinFarm(selectedFarmId);
    return () => leaveFarm(selectedFarmId);
  }, [selectedFarmId, loadFarmTwin, joinFarm, leaveFarm]);

  useEffect(() => {
    if (!socket) return;
    const handleZoneUpdate = (payload) => {
      if (String(payload.farmId) !== String(selectedFarmId)) return;
      setZones((prev) =>
        prev.map((z) => (String(z._id) === String(payload.zoneId) ? { ...z, twinState: payload.twinState } : z))
      );
      setSelectedZone((prev) =>
        prev && String(prev._id) === String(payload.zoneId) ? { ...prev, twinState: payload.twinState } : prev
      );
      if (payload.waterTankLevelPct !== undefined) {
        setFarmDetail((prev) => (prev ? { ...prev, waterTankLevelPct: payload.waterTankLevelPct } : prev));
      }
    };
    socket.on('twin:zone_updated', handleZoneUpdate);
    return () => socket.off('twin:zone_updated', handleZoneUpdate);
  }, [socket, selectedFarmId]);

  const toggleSimulator = async () => {
    try {
      const action = simStatus.running ? 'pause' : 'start';
      const res = await api.post('/sensors/simulator', { action, farmId: selectedFarmId, intervalSec: 6 });
      setSimStatus(res.data.data);
      toast.info(res.data.message);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const runSingleSyncTick = async () => {
    try {
      const res = await api.post('/sensors/simulator', { action: 'tick', farmId: selectedFarmId });
      setSimStatus(res.data.data);
      await loadFarmTwin(selectedFarmId);
      toast.success('Digital Twin synchronized with latest simulated telemetry');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <SkeletonGrid count={4} />;

  const selectedPreds = zonePredictions.filter((p) => String(p.zone?._id || p.zone) === String(selectedZone?._id));
  const selectedRecs = zoneRecommendations.filter((r) => String(r.zone?._id || r.zone) === String(selectedZone?._id));

  return (
    <div>
      <PageHeader
        title="3D Farm Digital Twin"
        subtitle="Interactive Three.js virtual twin synchronized live with MongoDB zone telemetry, IoT sensors, and AI predictions."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedFarmId}
              onChange={(e) => setSelectedFarmId(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-medium"
            >
              {farms.map((f) => (
                <option key={f._id} value={f._id}>{f.name}</option>
              ))}
            </select>
            <Button variant={simStatus.running ? 'danger' : 'secondary'} size="sm" onClick={toggleSimulator}>
              {simStatus.running ? <><Pause className="w-3.5 h-3.5" /> Pause Live Sim</> : <><Play className="w-3.5 h-3.5" /> Start Live Sim</>}
            </Button>
            <Button variant="outline" size="sm" onClick={runSingleSyncTick}>
              <RefreshCw className="w-3.5 h-3.5" /> Sync Tick
            </Button>
          </div>
        }
      />

      {/* Visualization Mode & Camera Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 mb-4 flex flex-wrap items-center justify-between gap-3 shadow-card">
        <div className="flex flex-wrap items-center gap-1.5">
          {TWIN_MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                mode === m.id
                  ? 'bg-[#166534] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-[#166534]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <Camera className="w-4 h-4 text-slate-500 mr-1" />
          {['isometric', 'top', 'irrigation', 'canopy'].map((cam) => (
            <button
              key={cam}
              onClick={() => setCameraPreset(cam)}
              className={`px-2.5 py-1 rounded-md capitalize font-medium border ${
                cameraPreset === cam
                  ? 'border-[#059669] bg-emerald-50 text-[#166534]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cam}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: 3D Canvas + Selected Zone Telemetry Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 flex flex-col gap-3">
          <div className="h-[520px] bg-white rounded-xl border border-slate-200 p-2 shadow-card relative">
            <FarmTwinScene
              farm={farmDetail}
              zones={zones}
              sensors={sensors}
              mode={mode}
              selectedZoneId={selectedZone?._id}
              onSelectZone={setSelectedZone}
              cameraPreset={cameraPreset}
            />

            {/* Legend Overlay */}
            <div className="absolute bottom-4 left-4 bg-white/95 backdrop-blur px-3 py-2 rounded-lg border border-slate-200 shadow-sm flex flex-wrap gap-3 text-[11px]">
              {(LEGEND_BY_MODE[mode] || []).map((item) => (
                <div key={item.label} className="flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                  <span className="font-medium text-slate-700">{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Controls: Drag to rotate • Scroll to zoom • Right-drag to pan • Click any plot or sensor pole to inspect zone telemetry.
          </p>
        </div>

        {/* Zone Inspector Panel */}
        <SectionCard
          title={selectedZone ? selectedZone.name : 'Select a Farm Zone'}
          subtitle={
            selectedZone
              ? `${selectedZone.cropType} • ${selectedZone.area} acres • ${selectedZone.soilType}`
              : 'Click a 3D field plot to view live Digital Twin telemetry'
          }
          action={selectedZone && <DataSourceBadge source={selectedZone.twinState?.dataSource} />}
        >
          {!selectedZone ? (
            <p className="text-sm text-slate-500 py-8 text-center">No zone selected.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 px-3 py-2 rounded-lg">
                <span>Growth Stage: <strong className="text-slate-800">{selectedZone.growthStage}</strong></span>
                <span>Synced: {new Date(selectedZone.twinState?.lastSyncedAt).toLocaleTimeString()}</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-100">
                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <Droplets className="w-3.5 h-3.5 text-[#059669]" /> Soil Moisture
                  </div>
                  <p className="text-lg font-bold text-slate-800 mt-1">{selectedZone.twinState?.soilMoisture}%</p>
                </div>
                <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-100">
                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <Thermometer className="w-3.5 h-3.5 text-amber-600" /> Soil / Air Temp
                  </div>
                  <p className="text-lg font-bold text-slate-800 mt-1">
                    {selectedZone.twinState?.soilTemperature}° / {selectedZone.twinState?.airTemperature}°C
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <Activity className="w-3.5 h-3.5 text-[#166534]" /> Crop Health
                  </div>
                  <p className="text-lg font-bold text-slate-800 mt-1">{selectedZone.twinState?.cropHealthScore}/100</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <ShieldAlert className="w-3.5 h-3.5 text-slate-600" /> Risk Level
                  </div>
                  <div className="mt-1.5">
                    <Badge
                      variant={
                        selectedZone.twinState?.riskLevel === 'high'
                          ? 'danger'
                          : selectedZone.twinState?.riskLevel === 'moderate'
                          ? 'warning'
                          : 'success'
                      }
                    >
                      {selectedZone.twinState?.riskLevel?.toUpperCase()}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="text-xs bg-slate-50 rounded-lg p-3 border border-slate-100 space-y-1">
                <p className="font-semibold text-slate-700">Soil Chemistry</p>
                <p className="text-slate-600">
                  pH: <strong>{selectedZone.twinState?.soilPH}</strong> • N: <strong>{selectedZone.twinState?.nitrogen}</strong> • P: <strong>{selectedZone.twinState?.phosphorus}</strong> • K: <strong>{selectedZone.twinState?.potassium}</strong> ppm
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#059669]" /> Zone AI Predictions
                </p>
                {selectedPreds.length === 0 ? (
                  <p className="text-xs text-slate-400">No predictions saved for this zone yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedPreds.slice(0, 2).map((p) => (
                      <div key={p._id} className="text-xs p-2.5 rounded-lg bg-emerald-50/50 border border-emerald-100">
                        <span className="font-semibold uppercase text-[#166534]">{p.predictionType.replace('_', ' ')}:</span>{' '}
                        <span className="text-slate-700">{p.confidenceOrRange}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">Active Recommendations</p>
                {selectedRecs.length === 0 ? (
                  <p className="text-xs text-slate-400">No pending recommendations for this zone.</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedRecs.slice(0, 2).map((r) => (
                      <div key={r._id} className="text-xs p-2.5 rounded-lg bg-amber-50/60 border border-amber-200">
                        <p className="font-semibold text-slate-800">{r.title}</p>
                        <p className="text-slate-600 mt-0.5">{r.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
