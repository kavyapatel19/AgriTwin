import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
} from 'recharts';
import { FlaskConical, Play, RotateCcw, GitCompare, AlertCircle } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import FarmTwinScene from '../digital-twin/FarmTwinScene';
import { PageHeader, SectionCard, Badge, Button } from '../components/UI';

const SCENARIOS = [
  { id: 'increase_irrigation', label: 'Increase Irrigation (+%)' },
  { id: 'decrease_irrigation', label: 'Decrease Irrigation (-%)' },
  { id: 'increase_temperature', label: 'Increase Temperature (+°C)' },
  { id: 'decrease_rainfall', label: 'Decrease Rainfall (-%)' },
  { id: 'change_soil_moisture', label: 'Set Starting Soil Moisture (%)' },
  { id: 'change_fertilizer', label: 'Change Fertilizer Quantity (%)' },
  { id: 'change_crop_variety', label: 'Switch Crop Variety (Virtual)' },
  { id: 'change_planting_date', label: 'Shift Planting Date (Days)' },
  { id: 'compare_irrigation_schedules', label: 'Compare Irrigation Schedules' },
];

export default function SimulationLabPage() {
  const toast = useToast();
  const [farms, setFarms] = useState([]);
  const [zones, setZones] = useState([]);
  const [varieties, setVarieties] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [compareData, setCompareData] = useState(null);
  const [activeSim, setActiveSim] = useState(null);
  const [running, setRunning] = useState(false);

  const [form, setForm] = useState({
    farmId: '',
    zoneId: '',
    name: '',
    scenarioType: 'increase_irrigation',
    irrigationDeltaPct: 30,
    temperatureDeltaC: 0,
    rainfallDeltaPct: 0,
    targetSoilMoisture: 55,
    fertilizerDeltaPct: 0,
    cropVarietyName: '',
    plantingDateShiftDays: 0,
    irrigationScheduleFrequencyDays: 2,
    horizonDays: 14,
  });

  useEffect(() => {
    Promise.all([api.get('/farms'), api.get('/crop-varieties'), api.get('/simulations')])
      .then(([fRes, vRes, sRes]) => {
        const fList = fRes.data.data || [];
        setFarms(fList);
        setVarieties(vRes.data.data || []);
        const sList = sRes.data.data || [];
        setHistory(sList);
        if (sList.length > 0) setActiveSim(sList[0]);
        if (fList.length > 0) {
          setForm((prev) => ({ ...prev, farmId: fList[0]._id }));
        }
      })
      .catch((err) => toast.error(getErrorMessage(err)));
  }, [toast]);

  useEffect(() => {
    if (!form.farmId) return;
    api.get(`/farms/${form.farmId}/zones`).then((res) => {
      const zList = res.data.data || [];
      setZones(zList);
      if (zList.length > 0) {
        setForm((prev) => ({
          ...prev,
          zoneId: zList[0]._id,
          cropVarietyName: zList[0].cropType,
          targetSoilMoisture: zList[0].twinState?.soilMoisture || 50,
        }));
      }
    });
  }, [form.farmId]);

  const handleRun = async (e) => {
    e.preventDefault();
    setRunning(true);
    try {
      const res = await api.post('/simulations', {
        farmId: form.farmId,
        zoneId: form.zoneId,
        name: form.name || undefined,
        scenarioType: form.scenarioType,
        parameters: {
          irrigationDeltaPct: Number(form.irrigationDeltaPct),
          temperatureDeltaC: Number(form.temperatureDeltaC),
          rainfallDeltaPct: Number(form.rainfallDeltaPct),
          targetSoilMoisture: form.scenarioType === 'change_soil_moisture' ? Number(form.targetSoilMoisture) : undefined,
          fertilizerDeltaPct: Number(form.fertilizerDeltaPct),
          cropVarietyName: form.cropVarietyName,
          plantingDateShiftDays: Number(form.plantingDateShiftDays),
          irrigationScheduleFrequencyDays: Number(form.irrigationScheduleFrequencyDays),
          horizonDays: Number(form.horizonDays),
        },
      });
      const sim = res.data.data;
      setActiveSim(sim);
      setHistory((prev) => [sim, ...prev]);
      toast.success('Virtual simulation completed (live farm records untouched)');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRunning(false);
    }
  };

  const handleRerun = async (sim) => {
    setForm({
      farmId: sim.farm?._id || sim.farm,
      zoneId: sim.zone?._id || sim.zone,
      name: `${sim.name} (Re-run)`,
      scenarioType: sim.scenarioType,
      irrigationDeltaPct: sim.parameters?.irrigationDeltaPct ?? 0,
      temperatureDeltaC: sim.parameters?.temperatureDeltaC ?? 0,
      rainfallDeltaPct: sim.parameters?.rainfallDeltaPct ?? 0,
      targetSoilMoisture: sim.parameters?.targetSoilMoisture ?? 50,
      fertilizerDeltaPct: sim.parameters?.fertilizerDeltaPct ?? 0,
      cropVarietyName: sim.parameters?.cropVarietyName || '',
      plantingDateShiftDays: sim.parameters?.plantingDateShiftDays ?? 0,
      irrigationScheduleFrequencyDays: sim.parameters?.irrigationScheduleFrequencyDays ?? 3,
      horizonDays: sim.parameters?.horizonDays ?? 14,
    });
    toast.info('Loaded scenario parameters into controls. Click Run Virtual Simulation.');
  };

  const handleCompare = async () => {
    if (selectedIds.length < 2) {
      toast.warning('Select at least 2 saved simulations to compare.');
      return;
    }
    try {
      const res = await api.post('/simulations/compare', { simulationIds: selectedIds });
      setCompareData(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const virtualZones = zones.map((z) => {
    if (activeSim && String(z._id) === String(activeSim.zone?._id || activeSim.zone)) {
      return {
        ...z,
        name: `${z.name} [SIM]`,
        twinState: {
          ...z.twinState,
          soilMoisture: activeSim.simulated.soilMoisture,
          airTemperature: activeSim.simulated.temperature,
          cropHealthScore: activeSim.simulated.cropHealthScore,
          riskLevel:
            activeSim.simulated.cropStressRiskPct > 55
              ? 'high'
              : activeSim.simulated.cropStressRiskPct > 30
              ? 'moderate'
              : 'low',
        },
      };
    }
    return z;
  });

  return (
    <div>
      <PageHeader
        title="What-If Simulation Lab"
        subtitle="Test irrigation, climate, fertilizer, and crop scenarios in an isolated virtual twin without modifying live MongoDB farm records."
        actions={<Badge variant="simulated">VIRTUAL SANDBOX • NON-DESTRUCTIVE</Badge>}
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Controls Panel */}
        <SectionCard title="Scenario Configuration" subtitle="Adjust sliders & parameters">
          <form onSubmit={handleRun} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Farm</label>
                <select
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  value={form.farmId}
                  onChange={(e) => setForm({ ...form, farmId: e.target.value })}
                >
                  {farms.map((f) => (
                    <option key={f._id} value={f._id}>{f.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Zone</label>
                <select
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  value={form.zoneId}
                  onChange={(e) => setForm({ ...form, zoneId: e.target.value })}
                >
                  {zones.map((z) => (
                    <option key={z._id} value={z._id}>{z.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Simulation Scenario</label>
              <select
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                value={form.scenarioType}
                onChange={(e) => setForm({ ...form, scenarioType: e.target.value })}
              >
                {SCENARIOS.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Scenario Title (Optional)</label>
              <input
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                placeholder="e.g., Heatwave +20% Drip Test"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            {/* Interactive Sliders */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700">Irrigation Delta</span>
                  <span className="font-bold text-[#166534]">{form.irrigationDeltaPct}%</span>
                </div>
                <input
                  type="range"
                  min="-60"
                  max="80"
                  step="5"
                  value={form.irrigationDeltaPct}
                  onChange={(e) => setForm({ ...form, irrigationDeltaPct: e.target.value })}
                  className="w-full accent-[#166534]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700">Temperature Shift</span>
                  <span className="font-bold text-amber-600">{form.temperatureDeltaC > 0 ? `+${form.temperatureDeltaC}` : form.temperatureDeltaC}°C</span>
                </div>
                <input
                  type="range"
                  min="-5"
                  max="10"
                  step="0.5"
                  value={form.temperatureDeltaC}
                  onChange={(e) => setForm({ ...form, temperatureDeltaC: e.target.value })}
                  className="w-full accent-amber-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700">Rainfall Change</span>
                  <span className="font-bold text-sky-600">{form.rainfallDeltaPct}%</span>
                </div>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  step="10"
                  value={form.rainfallDeltaPct}
                  onChange={(e) => setForm({ ...form, rainfallDeltaPct: e.target.value })}
                  className="w-full accent-sky-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700">Fertilizer Adjustment</span>
                  <span className="font-bold text-[#059669]">{form.fertilizerDeltaPct}%</span>
                </div>
                <input
                  type="range"
                  min="-50"
                  max="60"
                  step="5"
                  value={form.fertilizerDeltaPct}
                  onChange={(e) => setForm({ ...form, fertilizerDeltaPct: e.target.value })}
                  className="w-full accent-[#059669]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Irrig. Interval (Days)</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={form.irrigationScheduleFrequencyDays}
                    onChange={(e) => setForm({ ...form, irrigationScheduleFrequencyDays: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Horizon (Days)</label>
                  <input
                    type="number"
                    min="5"
                    max="30"
                    value={form.horizonDays}
                    onChange={(e) => setForm({ ...form, horizonDays: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {form.scenarioType === 'change_soil_moisture' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Target Starting Moisture (%)</label>
                  <input
                    type="number"
                    min="10"
                    max="90"
                    value={form.targetSoilMoisture}
                    onChange={(e) => setForm({ ...form, targetSoilMoisture: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              {form.scenarioType === 'change_crop_variety' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Virtual Crop Variety</label>
                  <select
                    className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                    value={form.cropVarietyName}
                    onChange={(e) => setForm({ ...form, cropVarietyName: e.target.value })}
                  >
                    {varieties.map((v) => (
                      <option key={v._id} value={v.name}>{v.name} ({v.varietyCode})</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <Button type="submit" loading={running} className="w-full">
              <Play className="w-4 h-4" /> Run Virtual Simulation
            </Button>
          </form>
        </SectionCard>

        {/* Results & Charts */}
        <div className="xl:col-span-2 space-y-5">
          {activeSim ? (
            <>
              <SectionCard
                title={activeSim.name}
                subtitle={activeSim.summary}
                action={<Badge variant="simulated">SIMULATED RESULT</Badge>}
              >
                {/* Before & After Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-5">
                  {[
                    {
                      label: 'Soil Moisture',
                      base: activeSim.baseline?.soilMoisture ?? 0,
                      sim: activeSim.simulated?.soilMoisture ?? 0,
                      unit: '%',
                      higherBetter: true,
                    },
                    {
                      label: 'Est. Yield',
                      base: activeSim.baseline?.estimatedYieldTons ?? 0,
                      sim: activeSim.simulated?.estimatedYieldTons ?? 0,
                      unit: ' t',
                      higherBetter: true,
                    },
                    {
                      label: 'Stress Risk',
                      base: activeSim.baseline?.cropStressRiskPct ?? 0,
                      sim: activeSim.simulated?.cropStressRiskPct ?? 0,
                      unit: '%',
                      higherBetter: false,
                    },
                    {
                      label: 'Water Use',
                      base: Math.round((activeSim.baseline?.waterConsumptionLiters || 0) / 1000),
                      sim: Math.round((activeSim.simulated?.waterConsumptionLiters || 0) / 1000),
                      unit: 'k L',
                      higherBetter: false,
                    },
                    {
                      label: 'Resource Eff.',
                      base: activeSim.baseline?.resourceEfficiencyPct ?? 0,
                      sim: activeSim.simulated?.resourceEfficiencyPct ?? 0,
                      unit: '%',
                      higherBetter: true,
                    },
                  ].map((m) => {
                    const diff = Number((m.sim - m.base).toFixed(1));
                    const isPositive = m.higherBetter ? diff >= 0 : diff <= 0;
                    return (
                      <div key={m.label} className="p-3 rounded-xl bg-[#F8FAF7] border border-slate-200/80">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-[11px] font-medium text-[#64748B]">{m.label}</p>
                          {diff !== 0 && (
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                                isPositive ? 'bg-emerald-100 text-[#166534]' : 'bg-red-100 text-[#DC2626]'
                              }`}
                            >
                              {diff > 0 ? `+${diff}` : diff}{m.unit}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-1 tabular-nums">Base: {m.base}{m.unit}</p>
                        <p className="text-base font-bold text-[#1E293B] tabular-nums">{m.sim}{m.unit}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Projection Chart */}
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={activeSim.simulated?.dailyProjection || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="day" tickFormatter={(v) => `D${v}`} tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="baselineMoisture" name="Baseline Moisture %" stroke="#64748B" strokeDasharray="4 4" />
                      <Line type="monotone" dataKey="simulatedMoisture" name="Simulated Moisture %" stroke="#059669" strokeWidth={2.5} />
                      <Line type="monotone" dataKey="simulatedStress" name="Simulated Stress %" stroke="#F59E0B" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 pt-4 border-t border-slate-100 text-xs">
                  <div>
                    <p className="font-semibold text-slate-700 mb-1 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 text-[#059669]" /> Model Assumptions
                    </p>
                    <ul className="list-disc pl-4 text-slate-600 space-y-1">
                      {(activeSim.assumptions || []).map((a, i) => <li key={i}>{a}</li>)}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700 mb-1">Recommended Actions</p>
                    <ul className="list-disc pl-4 text-slate-600 space-y-1">
                      {(activeSim.recommendedActions || []).map((a, i) => <li key={i}>{a}</li>)}
                    </ul>
                  </div>
                </div>
              </SectionCard>

              {/* 3D Digital Twin Simulated Preview */}
              <SectionCard title="3D Digital Twin Simulated Preview" subtitle="Reflects virtual moisture & stress outcomes on the selected zone">
                <div className="h-72">
                  <FarmTwinScene
                    zones={virtualZones}
                    mode="moisture"
                    selectedZoneId={activeSim.zone?._id || activeSim.zone}
                    onSelectZone={() => {}}
                  />
                </div>
              </SectionCard>
            </>
          ) : (
            <SectionCard title="Simulation Output">
              <div className="py-12 text-center text-sm text-slate-500">
                <FlaskConical className="w-8 h-8 text-[#059669] mx-auto mb-2" />
                Configure scenario sliders and click <strong>Run Virtual Simulation</strong>.
              </div>
            </SectionCard>
          )}
        </div>
      </div>

      {/* Saved Simulation History & Multi-Scenario Comparison */}
      <div className="mt-6">
        <SectionCard
          title="Saved Simulation History & Multi-Scenario Comparison"
          subtitle="Select 2 or more simulations to compare outcomes side by side"
          action={
            <Button variant="secondary" size="sm" onClick={handleCompare}>
              <GitCompare className="w-4 h-4" /> Compare Selected ({selectedIds.length})
            </Button>
          }
        >
          {compareData && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-50/50 border border-emerald-200">
              <h3 className="text-sm font-bold text-[#166534] mb-3">Scenario Comparison Chart</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={compareData.comparisonTable}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="simulatedYield" name="Simulated Yield (t)" fill="#166534" />
                    <Bar dataKey="simulatedMoisture" name="Simulated Moisture (%)" fill="#059669" />
                    <Bar dataKey="simulatedStress" name="Stress Risk (%)" fill="#F59E0B" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2.5 pr-3">Compare</th>
                  <th className="py-2.5 pr-3">Scenario</th>
                  <th className="py-2.5 pr-3">Zone</th>
                  <th className="py-2.5 pr-3">Moisture</th>
                  <th className="py-2.5 pr-3">Est. Yield</th>
                  <th className="py-2.5 pr-3">Stress Risk</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(s._id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, s._id] : prev.filter((id) => id !== s._id)
                          )
                        }
                      />
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-slate-800">{s.name}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{s.zone?.name || '-'}</td>
                    <td className="py-2.5 pr-3 font-semibold text-[#059669]">{s.simulated?.soilMoisture}%</td>
                    <td className="py-2.5 pr-3 font-semibold">{s.simulated?.estimatedYieldTons} t</td>
                    <td className="py-2.5 pr-3">{s.simulated?.cropStressRiskPct}%</td>
                    <td className="py-2.5 text-right space-x-2">
                      <button onClick={() => setActiveSim(s)} className="text-[#166534] font-semibold hover:underline">
                        View
                      </button>
                      <button onClick={() => handleRerun(s)} className="text-slate-600 hover:underline inline-flex items-center gap-0.5">
                        <RotateCcw className="w-3 h-3" /> Rerun
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
