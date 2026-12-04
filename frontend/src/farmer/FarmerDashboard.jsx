import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Tractor,
  MapPin,
  Layers,
  Droplets,
  HeartPulse,
  Waves,
  Cpu,
  BellRing,
  Wheat,
  CloudSun,
  Box,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import FarmMap from '../components/FarmMap';
import { PageHeader, StatCard, SectionCard, Badge, SkeletonGrid, DataSourceBadge } from '../components/UI';

export default function FarmerDashboard() {
  const { socket } = useSocket();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    try {
      const res = await api.get('/farms/dashboard/summary');
      setData(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onUpdate = () => loadDashboard();
    socket.on('twin:zone_updated', onUpdate);
    socket.on('notification:new', onUpdate);
    return () => {
      socket.off('twin:zone_updated', onUpdate);
      socket.off('notification:new', onUpdate);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket]);

  const acknowledgeRec = async (id) => {
    try {
      await api.put(`/recommendations/${id}`, { status: 'implemented' });
      toast.success('Recommendation marked as implemented');
      loadDashboard();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading || !data) return <SkeletonGrid count={8} />;

  const o = data.overview;

  return (
    <div>
      <PageHeader
        title="Farmer Digital Twin Overview"
        subtitle="Live operational telemetry, AI insights, and agronomic status across your farms."
        actions={
          <Link
            to="/farmer/digital-twin"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#166534] hover:bg-[#14532d] text-white text-sm font-medium"
          >
            <Box className="w-4 h-4 text-[#84CC16]" /> Launch 3D Digital Twin
          </Link>
        }
      />

      {/* 9 Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-6">
        <StatCard title="Total Farms" value={o.totalFarms} icon={Tractor} tone="green" subtitle={`${o.totalCropZones} Active Zones`} />
        <StatCard title="Cultivated Area" value={`${o.totalCultivatedArea} ac`} icon={MapPin} tone="emerald" />
        <StatCard title="Avg Soil Moisture" value={`${o.avgSoilMoisture}%`} icon={Droplets} tone={o.avgSoilMoisture < 35 ? 'amber' : 'emerald'} />
        <StatCard title="Avg Crop Health" value={`${o.avgCropHealth}/100`} icon={HeartPulse} tone={o.avgCropHealth < 70 ? 'amber' : 'green'} />
        <StatCard title="Water Consumed" value={`${o.waterConsumptionLiters.toLocaleString()} L`} icon={Waves} tone="lime" />
        <StatCard title="Crop Zones" value={o.totalCropZones} icon={Layers} tone="green" />
        <StatCard title="Active Sensors" value={`${o.activeSensors} / ${o.totalSensors}`} icon={Cpu} tone="emerald" />
        <StatCard title="Pending Alerts" value={o.pendingAlerts} icon={BellRing} tone={o.pendingAlerts > 0 ? 'red' : 'green'} />
        <StatCard title="Predicted Yield" value={`${o.predictedCropYieldTons} t`} icon={Wheat} tone="lime" subtitle="From saved AI forecasts" />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        <SectionCard title="Soil Moisture & Temp Trend" subtitle="Aggregated across farm zones" className="lg:col-span-1">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.charts.soilMoistureChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="moisture" name="Moisture %" stroke="#059669" fill="#D1FAE5" strokeWidth={2} />
                <Area type="monotone" dataKey="soilTemp" name="Soil Temp °C" stroke="#F59E0B" fill="#FEF3C7" strokeWidth={1.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard title="Temperature & Humidity" subtitle="Weather telemetry history" className="lg:col-span-1">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.charts.tempHumidityChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="temperature" name="Temp °C" stroke="#DC2626" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="humidity" name="Humidity %" stroke="#059669" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard title="Water Consumption Analytics" subtitle="Recent irrigation cycles (Liters)" className="lg:col-span-1">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.waterAnalytics}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="liters" name="Volume (L)" fill="#166534" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      {/* Zones Health & Weather + Map */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        <SectionCard
          title="Zone Crop Health & Growth Status"
          action={<Link to="/farmer/farms" className="text-xs font-semibold text-[#059669] hover:underline">Manage Zones →</Link>}
          className="lg:col-span-2"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-3">Zone</th>
                  <th className="py-2 pr-3">Crop & Stage</th>
                  <th className="py-2 pr-3">Moisture</th>
                  <th className="py-2 pr-3">Health</th>
                  <th className="py-2 pr-3">Risk</th>
                  <th className="py-2">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.zones.map((z) => (
                  <tr key={z._id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-semibold text-slate-800">{z.name}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{z.cropType} • {z.growthStage}</td>
                    <td className="py-2.5 pr-3 font-semibold">{z.twinState?.soilMoisture}%</td>
                    <td className="py-2.5 pr-3">{z.twinState?.cropHealthScore}/100</td>
                    <td className="py-2.5 pr-3">
                      <Badge variant={z.twinState?.riskLevel === 'high' ? 'danger' : z.twinState?.riskLevel === 'moderate' ? 'warning' : 'success'}>
                        {z.twinState?.riskLevel}
                      </Badge>
                    </td>
                    <td className="py-2.5"><DataSourceBadge source={z.twinState?.dataSource} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          title="Weather & Farm Geography"
          action={<Link to="/farmer/weather" className="text-xs font-semibold text-[#059669] hover:underline">Forecast →</Link>}
        >
          {data.latestWeather ? (
            <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/60 border border-emerald-100 mb-3">
              <div className="flex items-center gap-3">
                <CloudSun className="w-8 h-8 text-[#166534]" />
                <div>
                  <p className="text-lg font-bold text-slate-800">{data.latestWeather.temperature}°C</p>
                  <p className="text-xs text-slate-600">{data.latestWeather.condition} • Humidity {data.latestWeather.humidity}%</p>
                </div>
              </div>
              <Badge variant="neutral">{data.latestWeather.source}</Badge>
            </div>
          ) : (
            <p className="text-xs text-slate-500 mb-3">No weather record available yet.</p>
          )}
          <FarmMap farms={data.farms} height="190px" />
        </SectionCard>
      </div>

      {/* Alerts, AI Recommendations, Recent Activities & Sensors */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <SectionCard title="Critical Alerts" subtitle="Unresolved farm & sensor alerts">
          {data.alerts.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No active alerts. All zones nominal.</p>
          ) : (
            <div className="space-y-2.5">
              {data.alerts.slice(0, 4).map((a) => (
                <div key={a._id} className="p-3 rounded-lg border border-red-200/80 bg-red-50/40 text-xs">
                  <div className="flex items-center justify-between">
                    <Badge variant={a.severity === 'critical' ? 'danger' : 'warning'}>{a.severity}</Badge>
                    <span className="text-[11px] text-slate-400">{new Date(a.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="font-semibold text-slate-800 mt-1">{a.title}</p>
                  <p className="text-slate-600 mt-0.5">{a.message}</p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="AI & Expert Recommendations" subtitle="Actionable agronomic steps">
          {data.recommendations.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No pending recommendations.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recommendations.slice(0, 4).map((r) => (
                <div key={r._id} className="p-3 rounded-lg border border-slate-200 bg-[#F8FAF7] text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={r.priority === 'critical' ? 'danger' : r.priority === 'high' ? 'warning' : 'success'}>
                      {r.priority} • {r.source}
                    </Badge>
                    <button
                      onClick={() => acknowledgeRec(r._id)}
                      className="text-[#166534] font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Done
                    </button>
                  </div>
                  <p className="font-semibold text-slate-800 mt-1.5">{r.title}</p>
                  <p className="text-slate-600 mt-0.5">{r.description}</p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Sensor Status & Recent Activity"
          action={<Link to="/farmer/sensors" className="text-xs font-semibold text-[#059669] hover:underline flex items-center gap-0.5">Simulator <ArrowRight className="w-3 h-3" /></Link>}
        >
          <div className="space-y-2 mb-4">
            {data.sensors.slice(0, 4).map((s) => (
              <div key={s._id} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 border border-slate-100">
                <div>
                  <p className="font-semibold text-slate-800">{s.deviceId}</p>
                  <p className="text-[11px] text-slate-500">{s.name}</p>
                </div>
                <Badge variant={s.status === 'online' ? 'success' : s.status === 'warning' ? 'warning' : 'danger'}>
                  {s.status}
                </Badge>
              </div>
            ))}
          </div>
          <p className="text-xs font-semibold text-slate-700 mb-1.5">Recent Farm Activities</p>
          <div className="space-y-1.5">
            {data.recentActivities.slice(0, 3).map((act) => (
              <div key={act._id} className="text-xs text-slate-600 flex justify-between">
                <span className="truncate">{act.activityType}: {act.description}</span>
                <span className="text-[11px] text-slate-400 shrink-0 ml-2">{new Date(act.activityDate).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
