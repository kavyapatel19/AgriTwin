const mongoose = require('mongoose');

const sensorDeviceSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    deviceId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['Soil Probe', 'Weather Station', 'Flow Meter', 'NPK Sensor', 'ESP32 Multi-Node'],
      default: 'ESP32 Multi-Node',
    },
    hardwareModel: { type: String, default: 'ESP32-WROOM-32' },
    protocol: { type: String, enum: ['MQTT', 'HTTP', 'SIMULATED'], default: 'SIMULATED' },
    mqttTopic: { type: String, default: '' },
    status: { type: String, enum: ['online', 'offline', 'warning', 'paused'], default: 'online', index: true },
    batteryLevel: { type: Number, default: 94, min: 0, max: 100 },
    signalStrengthDbm: { type: Number, default: -62 },
    lastSeenAt: { type: Date, default: Date.now },
    isSimulated: { type: Boolean, default: true },
    firmwareVersion: { type: String, default: 'v1.4.2' },
    connectionHistory: [
      {
        status: String,
        timestamp: { type: Date, default: Date.now },
        note: String,
      },
    ],
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'sensorDevices' }
);

module.exports = mongoose.model('SensorDevice', sensorDeviceSchema);
