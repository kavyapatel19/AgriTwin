const mqtt = require('mqtt');
const { ingestSensorTelemetry } = require('../services/telemetryService');

let client = null;

function initMQTT(io) {
  const brokerUrl = process.env.MQTT_BROKER_URL;
  if (!brokerUrl) {
    console.log('[MQTT] MQTT_BROKER_URL not configured — IoT broker listener disabled (HTTP & Simulator active).');
    return null;
  }

  const prefix = process.env.MQTT_TOPIC_PREFIX || 'agritwin/sensors';
  client = mqtt.connect(brokerUrl, {
    username: process.env.MQTT_USERNAME || undefined,
    password: process.env.MQTT_PASSWORD || undefined,
    reconnectPeriod: 10000,
  });

  client.on('connect', () => {
    console.log(`[MQTT] Connected to ${brokerUrl}, subscribing to ${prefix}/#`);
    client.subscribe(`${prefix}/#`);
  });

  client.on('message', async (topic, message) => {
    try {
      const payload = JSON.parse(message.toString());
      await ingestSensorTelemetry({
        deviceId: payload.deviceId,
        zoneId: payload.zoneId,
        soilMoisture: payload.soilMoisture,
        soilTemperature: payload.soilTemperature,
        airTemperature: payload.airTemperature,
        humidity: payload.humidity,
        soilPH: payload.soilPH,
        nitrogen: payload.nitrogen,
        phosphorus: payload.phosphorus,
        potassium: payload.potassium,
        waterFlowLiters: payload.waterFlowLiters || 0,
        source: 'IOT',
        rawPayload: { topic, ...payload },
        io,
      });
    } catch (err) {
      console.error('[MQTT] Failed to process sensor payload:', err.message);
    }
  });

  client.on('error', (err) => {
    console.warn('[MQTT] Connection warning:', err.message);
  });

  return client;
}

function getMQTTStatus() {
  return {
    configured: Boolean(process.env.MQTT_BROKER_URL),
    connected: Boolean(client?.connected),
    topicPrefix: process.env.MQTT_TOPIC_PREFIX || 'agritwin/sensors',
  };
}

module.exports = { initMQTT, getMQTTStatus };
