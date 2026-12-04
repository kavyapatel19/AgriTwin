import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, Zap, WifiOff, Plus } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, SectionCard, Button, Badge, Modal } from '../components/UI';

export default function SensorsPage() {
  const { socket } = useSocket();
  const toast = useToast();
  const [farms, setFarms] = useState([]);
  const [zones, setZones] = useState([]);
  const [sensors, setSensors] = useState([]);
  const [simStatus, setSimStatus] = useState({ running: false, intervalSec: 8, tickCount: 0 });
  const [intervalSec, setIntervalSec] = useState(8);
  const [modalOpen, setModalOpen] = useState(false);
  const [newSensor, setNewSensor] = useState({
    zone: '',
    deviceId: '',
    name: '',
    type: 'ESP32 Multi-Node',
    protocol: 'MQTT',
  });

  const loadSensors = async () => {
    try {
      const res = await api.get('/sensors');
      setSensors(res.data.data.sensors || []);
      setSimStatus(res.data.data.simulatorStatus || { running: false, intervalSec: 8 });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadSensors();
    api.get('/farms').then(async (res) => {
      const fList = res.data.data || [];
      setFarms(fList);
      const zRes = await Promise.all(fList.map((f) => api.get(`/farms/${f._id}/zones`)));
      const allZ = zRes.flatMap((r) => r.data.data || []);
      setZones(allZ);
      if (allZ.length > 0) setNewSensor((p) => ({ ...p, zone: allZ[0]._id }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => loadSensors();
    socket.on('twin:zone_updated', refresh);
    socket.on('sensor:status_changed', refresh);
    return () => {
      socket.off('twin:zone_updated', refresh);
      socket.off('sensor:status_changed', refresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket]);

  const controlSim = async (action, extra = {}) => {
    try {
      const res = await api.post('/sensors/simulator', { action, intervalSec, ...extra });
      if (action !== 'toggle_disconnect') setSimStatus(res.data.data);
      toast.info(res.data.message);
      loadSensors();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleRegisterSensor = async (e) => {
    e.preventDefault();
    try {
      await api.post('/sensors', { ...newSensor, isSimulated: newSensor.protocol === 'SIMULATED' });
      toast.success('Sensor node registered');
      setModalOpen(false);
      loadSensors();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="IoT Sensors & Development Simulator"
        subtitle="Manage ESP32/Arduino MQTT nodes and run clearly labeled SIMULATED sensor telemetry."
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" /> Register Hardware Node
          </Button>
        }
      />

      {/* Simulator Control Bar */}
      <SectionCard
        title="Development Sensor Simulator"
        subtitle="Generates realistic soil moisture, temperature, humidity, and flow telemetry labeled SIMULATED."
        action={<Badge variant={simStatus.running ? 'simulated' : 'neutral'}>{simStatus.running ? 'RUNNING (SIMULATED)' : 'PAUSED'}</Badge>}
        className="mb-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700">Interval (sec):</span>
              <input
                type="number"
                min="3"
                max="120"
                value={intervalSec}
                onChange={(e) => setIntervalSec(Number(e.target.value))}
                className="w-20 px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <span className="text-xs text-slate-500">Ticks executed: <strong>{simStatus.tickCount || 0}</strong></span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => controlSim('start')}>
              <Play className="w-3.5 h-3.5" /> Start Simulator
            </Button>
            <Button variant="outline" size="sm" onClick={() => controlSim('pause')}>
              <Pause className="w-3.5 h-3.5" /> Pause
            </Button>
            <Button variant="outline" size="sm" onClick={() => controlSim('tick')}>
              <Zap className="w-3.5 h-3.5" /> Single Tick
            </Button>
            <Button variant="outline" size="sm" onClick={() => controlSim('reset')}>
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </Button>
          </div>
        </div>
      </SectionCard>

      {/* Sensor Devices Table */}
      <SectionCard title="Registered Sensor Devices & ESP32 / MQTT Endpoints">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Device ID</th>
                <th className="py-2.5 pr-3">Zone</th>
                <th className="py-2.5 pr-3">Protocol / Topic</th>
                <th className="py-2.5 pr-3">Live Telemetry</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sensors.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50">
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-slate-800">{s.deviceId}</p>
                    <p className="text-[11px] text-slate-500">{s.hardwareModel}</p>
                  </td>
                  <td className="py-3 pr-3">{s.farm?.name} / {s.zone?.name}</td>
                  <td className="py-3 pr-3">
                    <Badge variant={s.isSimulated ? 'simulated' : 'info'}>{s.isSimulated ? 'SIMULATED' : s.protocol}</Badge>
                    <p className="text-[10px] text-slate-400 mt-0.5 font-mono">{s.mqttTopic}</p>
                  </td>
                  <td className="py-3 pr-3">
                    Moist: <strong>{s.zone?.twinState?.soilMoisture ?? '-'}%</strong> • Temp: {s.zone?.twinState?.airTemperature ?? '-'}°C
                  </td>
                  <td className="py-3 pr-3">
                    <Badge variant={s.status === 'online' ? 'success' : s.status === 'warning' ? 'warning' : 'danger'}>
                      {s.status}
                    </Badge>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      onClick={() => controlSim('toggle_disconnect', { sensorId: s._id })}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-red-600"
                    >
                      <WifiOff className="w-3.5 h-3.5" /> {s.status === 'offline' ? 'Reconnect' : 'Simulate Disconnect'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Register ESP32 / Arduino Sensor Node">
        <form onSubmit={handleRegisterSensor} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Zone</label>
            <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={newSensor.zone} onChange={(e) => setNewSensor({ ...newSensor, zone: e.target.value })}>
              {zones.map((z) => <option key={z._id} value={z._id}>{z.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Device ID</label>
              <input required placeholder="ESP32-NODE-09" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={newSensor.deviceId} onChange={(e) => setNewSensor({ ...newSensor, deviceId: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Protocol</label>
              <select className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" value={newSensor.protocol} onChange={(e) => setNewSensor({ ...newSensor, protocol: e.target.value })}>
                <option value="MQTT">MQTT (Hardware)</option>
                <option value="HTTP">HTTP REST (ESP32)</option>
                <option value="SIMULATED">SIMULATED</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Sensor Name</label>
            <input required placeholder="Zone Soil & DHT22 Node" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" value={newSensor.name} onChange={(e) => setNewSensor({ ...newSensor, name: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Register Sensor</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
