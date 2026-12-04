const Farm = require('../models/Farm');
const FarmZone = require('../models/FarmZone');
const SensorDevice = require('../models/SensorDevice');
const SensorReading = require('../models/SensorReading');
const SoilReading = require('../models/SoilReading');
const { evaluateZoneAlertsAndRecommendations } = require('./recommendations/recommendationService');

function computeHealthAndRisk({ soilMoisture, airTemperature, soilPH }) {
  let score = 92;
  if (soilMoisture < 24) score -= 32;
  else if (soilMoisture < 34) score -= 18;
  else if (soilMoisture > 82) score -= 14;

  if (airTemperature > 37) score -= 16;
  else if (airTemperature > 34) score -= 8;
  else if (airTemperature < 12) score -= 12;

  if (soilPH < 5.6 || soilPH > 8.1) score -= 10;

  score = Math.max(20, Math.min(99, Math.round(score)));
  const riskLevel = score < 62 || soilMoisture < 24 ? 'high' : score < 78 || soilMoisture < 34 ? 'moderate' : 'low';
  return { cropHealthScore: score, riskLevel };
}

/**
 * Shared ingestion pipeline for ESP32/MQTT, REST telemetry, and Sensor Simulator.
 */
async function ingestSensorTelemetry({
  sensorId,
  deviceId,
  zoneId,
  soilMoisture,
  soilTemperature,
  airTemperature,
  humidity,
  soilPH,
  nitrogen,
  phosphorus,
  potassium,
  waterFlowLiters = 0,
  source = 'SIMULATED',
  rawPayload = {},
  io = null,
}) {
  let sensor = null;
  if (sensorId) sensor = await SensorDevice.findById(sensorId);
  else if (deviceId) sensor = await SensorDevice.findOne({ deviceId });

  const targetZoneId = zoneId || sensor?.zone;
  const zone = await FarmZone.findById(targetZoneId);
  if (!zone || zone.isDeleted) throw new Error('Target farm zone not found');

  const farm = await Farm.findById(zone.farm);
  if (!farm || farm.isDeleted) throw new Error('Target farm not found');

  const prev = zone.twinState;
  const nextMoisture = soilMoisture !== undefined ? Math.max(0, Math.min(100, Number(soilMoisture))) : prev.soilMoisture;
  const nextSoilTemp = soilTemperature !== undefined ? Number(soilTemperature) : prev.soilTemperature;
  const nextAirTemp = airTemperature !== undefined ? Number(airTemperature) : prev.airTemperature;
  const nextHumidity = humidity !== undefined ? Math.max(0, Math.min(100, Number(humidity))) : prev.humidity;
  const nextPH = soilPH !== undefined ? Math.max(0, Math.min(14, Number(soilPH))) : prev.soilPH;
  const nextN = nitrogen !== undefined ? Number(nitrogen) : prev.nitrogen;
  const nextP = phosphorus !== undefined ? Number(phosphorus) : prev.phosphorus;
  const nextK = potassium !== undefined ? Number(potassium) : prev.potassium;

  const { cropHealthScore, riskLevel } = computeHealthAndRisk({
    soilMoisture: nextMoisture,
    airTemperature: nextAirTemp,
    soilPH: nextPH,
  });

  if (sensor) {
    sensor.status = nextMoisture < 24 ? 'warning' : 'online';
    sensor.lastSeenAt = new Date();
    await sensor.save();

    await SensorReading.create({
      sensor: sensor._id,
      farm: farm._id,
      zone: zone._id,
      soilMoisture: nextMoisture,
      soilTemperature: nextSoilTemp,
      airTemperature: nextAirTemp,
      humidity: nextHumidity,
      soilPH: nextPH,
      nitrogen: nextN,
      phosphorus: nextP,
      potassium: nextK,
      waterFlowLiters,
      source,
      rawPayload,
      recordedAt: new Date(),
    });
  }

  await SoilReading.create({
    farm: farm._id,
    zone: zone._id,
    owner: zone.owner,
    moisture: nextMoisture,
    temperature: nextSoilTemp,
    ph: nextPH,
    nitrogen: nextN,
    phosphorus: nextP,
    potassium: nextK,
    fertilityScore: Math.round((nextN + nextP + nextK) / 2.2),
    source,
    sensorDevice: sensor?._id,
    recordedAt: new Date(),
  });

  zone.twinState = {
    soilMoisture: Number(nextMoisture.toFixed(1)),
    soilTemperature: Number(nextSoilTemp.toFixed(1)),
    airTemperature: Number(nextAirTemp.toFixed(1)),
    humidity: Number(nextHumidity.toFixed(1)),
    soilPH: Number(nextPH.toFixed(2)),
    nitrogen: Number(nextN.toFixed(1)),
    phosphorus: Number(nextP.toFixed(1)),
    potassium: Number(nextK.toFixed(1)),
    cropHealthScore,
    riskLevel,
    dataSource: source,
    lastSyncedAt: new Date(),
  };
  await zone.save();

  farm.lastTwinSyncAt = new Date();
  if (waterFlowLiters > 0 && farm.waterTankCapacityLiters > 0) {
    const pctUsed = (waterFlowLiters / farm.waterTankCapacityLiters) * 100;
    farm.waterTankLevelPct = Math.max(0, Number((farm.waterTankLevelPct - pctUsed).toFixed(1)));
  }
  await farm.save();

  const alerts = await evaluateZoneAlertsAndRecommendations({ zone, farm, io });

  if (io) {
    const payload = {
      farmId: String(farm._id),
      zoneId: String(zone._id),
      zoneName: zone.name,
      twinState: zone.twinState,
      waterTankLevelPct: farm.waterTankLevelPct,
      source,
      alertsCount: alerts.length,
    };
    io.to(`farm:${farm._id}`).emit('twin:zone_updated', payload);
    io.to(`user:${zone.owner}`).emit('twin:zone_updated', payload);
  }

  return { zone, farm, alerts };
}

module.exports = { ingestSensorTelemetry };
