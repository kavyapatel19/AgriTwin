import React, { useState, useEffect } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { CloudSun, Wind, Droplets, CloudRain, AlertTriangle } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, StatCard, Badge } from '../components/UI';

export default function WeatherPage() {
  const toast = useToast();
  const [farms, setFarms] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [currentData, setCurrentData] = useState(null);
  const [forecastData, setForecastData] = useState(null);

  useEffect(() => {
    api.get('/farms').then((res) => {
      const list = res.data.data || [];
      setFarms(list);
      if (list.length > 0) setSelectedFarmId(list[0]._id);
    });
  }, []);

  useEffect(() => {
    if (!selectedFarmId) return;
    Promise.all([
      api.get(`/weather/current?farmId=${selectedFarmId}`),
      api.get(`/weather/forecast?farmId=${selectedFarmId}`),
    ])
      .then(([cRes, fRes]) => {
        setCurrentData(cRes.data.data);
        setForecastData(fRes.data.data);
      })
      .catch((err) => toast.error(getErrorMessage(err)));
  }, [selectedFarmId, toast]);

  const cur = currentData?.current;
  const historyChart = (currentData?.history || [])
    .slice()
    .reverse()
    .map((w) => ({
      date: new Date(w.recordedAt).toLocaleDateString(),
      temp: w.temperature,
      humidity: w.humidity,
      rain: w.rainfallMm,
    }));

  return (
    <div>
      <PageHeader
        title="Weather Intelligence"
        subtitle="Farm-specific weather telemetry, forecasts, and severe weather advisories linked to irrigation & predictions."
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

      {currentData && !currentData.liveApiAvailable && (
        <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <p className="font-semibold">Live External Weather API Unavailable</p>
            <p className="mt-0.5">{currentData.unavailableReason}</p>
          </div>
        </div>
      )}

      {cur?.severeWarning && (
        <div className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-semibold">
          Severe Weather Warning: {cur.severeWarning}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Temperature" value={cur ? `${cur.temperature}°C` : 'N/A'} icon={CloudSun} tone="amber" subtitle={cur?.condition || 'No reading'} />
        <StatCard title="Humidity" value={cur ? `${cur.humidity}%` : 'N/A'} icon={Droplets} tone="emerald" />
        <StatCard title="Rainfall" value={cur ? `${cur.rainfallMm} mm` : 'N/A'} icon={CloudRain} tone="green" />
        <StatCard title="Wind Speed" value={cur ? `${cur.windSpeedKmh} km/h` : 'N/A'} icon={Wind} tone="slate" subtitle={cur ? `Source: ${cur.source}` : ''} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SectionCard title="Stored Weather History">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={historyChart}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="temp" name="Temp °C" stroke="#DC2626" strokeWidth={2} />
                <Line type="monotone" dataKey="humidity" name="Humidity %" stroke="#059669" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard
          title="Weather Forecast"
          action={<Badge variant={forecastData?.liveApiAvailable ? 'success' : 'warning'}>{forecastData?.liveApiAvailable ? 'LIVE' : 'UNAVAILABLE'}</Badge>}
        >
          {!forecastData?.liveApiAvailable ? (
            <p className="text-xs text-slate-500 py-8 text-center">{forecastData?.unavailableReason || 'Forecast unavailable.'}</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {forecastData.forecast.map((f, i) => (
                <div key={i} className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-[#F8FAF7] border border-slate-100">
                  <span className="font-medium text-slate-700">{f.timestamp}</span>
                  <span>{f.condition}</span>
                  <span className="font-bold text-slate-800">{f.temperature}°C</span>
                  <span className="text-sky-700">{f.rainfallMm} mm</span>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
