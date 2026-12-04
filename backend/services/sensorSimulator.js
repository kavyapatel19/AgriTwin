const FarmZone = require('../models/FarmZone');
const SensorDevice = require('../models/SensorDevice');
const Notification = require('../models/Notification');
const { ingestSensorTelemetry } = require('./telemetryService');

class SensorSimulator {
  constructor() {
    this.running = false;
    this.intervalSec = 8;
    this.timer = null;
    this.io = null;
    this.targetFarmId = null;
    this.tickCount = 0;
    this.lastTickAt = null;
  }

  attachIO(io) {
    this.io = io;
  }

  getStatus() {
    return {
      running: this.running,
      intervalSec: this.intervalSec,
      targetFarmId: this.targetFarmId,
      tickCount: this.tickCount,
      lastTickAt: this.lastTickAt,
      label: 'SIMULATED',
    };
  }

  start({ intervalSec, farmId } = {}) {
    if (intervalSec) this.intervalSec = Math.max(3, Math.min(120, Number(intervalSec)));
    if (farmId !== undefined) this.targetFarmId = farmId || null;

    if (this.timer) clearInterval(this.timer);
    this.running = true;
    this.timer = setInterval(() => {
      this.runTick().catch((err) => console.error('[SensorSimulator] Tick error:', err.message));
    }, this.intervalSec * 1000);

    // Run one immediate tick
    this.runTick().catch((err) => console.error('[SensorSimulator] Initial tick error:', err.message));
    return this.getStatus();
  }

  pause() {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    return this.getStatus();
  }

  async reset() {
    this.pause();
    this.tickCount = 0;
    this.lastTickAt = null;
    // Restore any offline simulated sensors back to online
    await SensorDevice.updateMany({ isSimulated: true, isDeleted: false }, { status: 'online' });
    return this.getStatus();
  }

  async simulateDisconnect({ sensorId }) {
    const sensor = await SensorDevice.findById(sensorId);
    if (!sensor) throw new Error('Sensor device not found');
    sensor.status = sensor.status === 'offline' ? 'online' : 'offline';
    sensor.connectionHistory.push({
      status: sensor.status,
      timestamp: new Date(),
      note: 'Simulated connection toggle',
    });
    await sensor.save();

    if (sensor.status === 'offline') {
      const alert = await Notification.create({
        user: sensor.owner,
        farm: sensor.farm,
        zone: sensor.zone,
        type: 'sensor_disconnection',
        severity: 'warning',
        title: `Sensor Disconnected: ${sensor.deviceId}`,
        message: `${sensor.name} stopped reporting (SIMULATED disconnect test).`,
        conditionKey: `sensor_offline_${sensor._id}`,
      });
      if (this.io) {
        this.io.to(`user:${sensor.owner}`).emit('notification:new', alert);
        this.io.to(`farm:${sensor.farm}`).emit('sensor:status_changed', {
          sensorId: sensor._id,
          deviceId: sensor.deviceId,
          status: sensor.status,
        });
      }
    } else if (this.io) {
      await Notification.updateMany(
        { conditionKey: `sensor_offline_${sensor._id}`, resolved: false },
        { resolved: true, resolvedAt: new Date() }
      );
      this.io.to(`farm:${sensor.farm}`).emit('sensor:status_changed', {
        sensorId: sensor._id,
        deviceId: sensor.deviceId,
        status: sensor.status,
      });
    }

    return sensor;
  }

  async runTick({ farmId } = {}) {
    const filter = { isDeleted: false, status: { $ne: 'offline' } };
    const effectiveFarmId = farmId || this.targetFarmId;
    if (effectiveFarmId) filter.farm = effectiveFarmId;

    const sensors = await SensorDevice.find(filter).limit(12);
    const updatedZones = [];

    for (const sensor of sensors) {
      const zone = await FarmZone.findById(sensor.zone);
      if (!zone || zone.isDeleted) continue;

      const t = zone.twinState;
      const valveGain = zone.irrigationConfig?.valveOpen ? 2.8 : -0.9;
      const moistureNoise = (Math.random() - 0.45) * 1.4;
      const nextMoisture = Math.max(12, Math.min(88, Number((t.soilMoisture + valveGain + moistureNoise).toFixed(1))));
      const nextAirTemp = Number(Math.max(15, Math.min(43, t.airTemperature + (Math.random() - 0.5) * 0.9)).toFixed(1));
      const nextSoilTemp = Number(Math.max(14, Math.min(36, t.soilTemperature + (Math.random() - 0.5) * 0.5)).toFixed(1));
      const nextHumidity = Number(Math.max(25, Math.min(92, t.humidity + (Math.random() - 0.5) * 2.2)).toFixed(1));
      const waterFlow = zone.irrigationConfig?.valveOpen ? Math.round((zone.irrigationConfig.flowRateLpm || 45) * (this.intervalSec / 60)) : 0;

      const res = await ingestSensorTelemetry({
        sensorId: sensor._id,
        zoneId: zone._id,
        soilMoisture: nextMoisture,
        soilTemperature: nextSoilTemp,
        airTemperature: nextAirTemp,
        humidity: nextHumidity,
        waterFlowLiters: waterFlow,
        source: 'SIMULATED',
        rawPayload: { simulatedTick: this.tickCount + 1 },
        io: this.io,
      });
      updatedZones.push(res.zone._id);
    }

    this.tickCount += 1;
    this.lastTickAt = new Date();
    return { tickCount: this.tickCount, zonesUpdated: updatedZones.length, timestamp: this.lastTickAt };
  }
}

module.exports = new SensorSimulator();
