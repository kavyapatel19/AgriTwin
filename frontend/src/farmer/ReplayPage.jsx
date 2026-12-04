import React, { useState, useEffect } from 'react';
import { History, Calendar } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import FarmTwinScene from '../digital-twin/FarmTwinScene';
import { PageHeader, SectionCard, Badge } from '../components/UI';

export default function ReplayPage() {
  const toast = useToast();
  const [farms, setFarms] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [replayData, setReplayData] = useState(null);
  const [mode, setMode] = useState('moisture');

  useEffect(() => {
    api.get('/farms').then((res) => {
      const list = res.data.data || [];
      setFarms(list);
      if (list.length > 0) setSelectedFarmId(list[0]._id);
    });
  }, []);

  useEffect(() => {
    if (!selectedFarmId) return;
    const q = selectedDate ? `?date=${selectedDate}` : '';
    api
      .get(`/farms/${selectedFarmId}/replay${q}`)
      .then((res) => {
        setReplayData(res.data.data);
        if (!selectedDate && res.data.data.availableDates?.length > 0) {
          setSelectedDate(res.data.data.availableDates[0].date);
        }
      })
      .catch((err) => toast.error(getErrorMessage(err)));
  }, [selectedFarmId, selectedDate, toast]);

  const snap = replayData?.selectedSnapshot;
  const replayZones = (snap?.zoneStates || []).map((z, idx) => ({
    _id: z.zone || `hist-${idx}`,
    name: z.zoneName,
    cropType: z.cropType,
    growthStage: z.growthStage,
    twinState: {
      soilMoisture: z.soilMoisture,
      soilTemperature: z.soilTemperature,
      airTemperature: snap.weatherSummary?.temperature || 28,
      soilPH: z.soilPH,
      cropHealthScore: z.cropHealthScore,
      riskLevel: z.riskLevel || 'low',
    },
  }));

  return (
    <div>
      <PageHeader
        title="Historical Digital Twin Replay"
        subtitle="Inspect stored farm snapshots from previous dates and replay historical conditions in 3D."
        actions={
          <div className="flex flex-wrap gap-2">
            <select
              value={selectedFarmId}
              onChange={(e) => {
                setSelectedDate('');
                setSelectedFarmId(e.target.value);
              }}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              {farms.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
            </select>
            <select
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              {(replayData?.availableDates || []).map((d) => (
                <option key={d.id} value={d.date}>{d.date} ({d.source})</option>
              ))}
            </select>
          </div>
        }
      />

      {!snap ? (
        <SectionCard title="No Stored Snapshot">
          <div className="py-10 text-center text-sm text-slate-500">
            <History className="w-8 h-8 mx-auto text-slate-400 mb-2" />
            No stored snapshot exists for the selected date. Select one of the available snapshot dates above.
          </div>
        </SectionCard>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <SectionCard
            title={`3D Replay – ${new Date(snap.snapshotDate).toLocaleDateString()}`}
            subtitle={`Weather: ${snap.weatherSummary?.temperature ?? '-'}°C • Humidity ${snap.weatherSummary?.humidity ?? '-'}% • Rain ${snap.weatherSummary?.rainfallMm ?? 0} mm`}
            action={
              <div className="flex gap-1.5">
                {['moisture', 'health', 'risk'].map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    className={`px-2.5 py-1 rounded text-xs capitalize font-semibold ${
                      mode === m ? 'bg-[#166534] text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            }
            className="xl:col-span-2"
          >
            <div className="h-[460px]">
              <FarmTwinScene zones={replayZones} mode={mode} onSelectZone={() => {}} />
            </div>
          </SectionCard>

          <div className="space-y-4">
            <SectionCard title="Recorded Zone Snapshots" action={<Badge variant="neutral"><Calendar className="w-3 h-3 mr-1" />{new Date(snap.snapshotDate).toLocaleDateString()}</Badge>}>
              <div className="space-y-2.5">
                {snap.zoneStates.map((z, i) => (
                  <div key={i} className="p-3 rounded-lg bg-[#F8FAF7] border border-slate-200 text-xs">
                    <div className="flex justify-between font-semibold text-slate-800">
                      <span>{z.zoneName}</span>
                      <span className="text-[#059669]">{z.soilMoisture}% moist</span>
                    </div>
                    <p className="text-slate-500 mt-1">
                      {z.cropType} ({z.growthStage}) • Health: <strong>{z.cropHealthScore}/100</strong> • pH: {z.soilPH}
                    </p>
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Day Irrigation & Predictions">
              <p className="text-xs font-semibold text-slate-700 mb-1">Irrigation Cycles ({replayData.dayIrrigations?.length || 0})</p>
              {replayData.dayIrrigations?.length === 0 ? (
                <p className="text-xs text-slate-400 mb-3">None recorded on this date.</p>
              ) : (
                <ul className="text-xs text-slate-600 space-y-1 mb-3">
                  {replayData.dayIrrigations.map((ir) => (
                    <li key={ir._id}>• {ir.zone?.name}: {ir.waterVolumeLiters} L ({ir.status})</li>
                  ))}
                </ul>
              )}
              <p className="text-xs font-semibold text-slate-700 mb-1">Recent AI Predictions Up To Date</p>
              <ul className="text-xs text-slate-600 space-y-1">
                {(replayData.dayPredictions || []).map((p) => (
                  <li key={p._id}>• {p.predictionType}: {p.confidenceOrRange}</li>
                ))}
              </ul>
            </SectionCard>
          </div>
        </div>
      )}
    </div>
  );
}
