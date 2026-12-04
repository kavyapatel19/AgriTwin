const mongoose = require('mongoose');

const sensorReadingSchema = new mongoose.Schema(
  {
    sensor: { type: mongoose.Schema.Types.ObjectId, ref: 'SensorDevice', required: true, index: true },
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone', required: true, index: true },
    soilMoisture: { type: Number, min: 0, max: 100 },
    soilTemperature: { type: Number },
    airTemperature: { type: Number },
    humidity: { type: Number, min: 0, max: 100 },
    soilPH: { type: Number, min: 0, max: 14 },
    nitrogen: { type: Number },
    phosphorus: { type: Number },
    potassium: { type: Number },
    waterFlowLiters: { type: Number, default: 0 },
    source: { type: String, enum: ['IOT', 'SIMULATED', 'MANUAL', 'SEEDED'], default: 'SIMULATED' },
    rawPayload: { type: mongoose.Schema.Types.Mixed },
    recordedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true, collection: 'sensorReadings' }
);

sensorReadingSchema.index({ farm: 1, zone: 1, recordedAt: -1 });

module.exports = mongoose.model('SensorReading', sensorReadingSchema);
