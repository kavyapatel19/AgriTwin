const mongoose = require('mongoose');

const soilReadingSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    moisture: { type: Number, required: true, min: 0, max: 100 },
    temperature: { type: Number, required: true },
    ph: { type: Number, required: true, min: 0, max: 14 },
    nitrogen: { type: Number, default: 50, min: 0 },
    phosphorus: { type: Number, default: 40, min: 0 },
    potassium: { type: Number, default: 50, min: 0 },
    fertilityScore: { type: Number, min: 0, max: 100 },
    ec: { type: Number, default: 1.2 },
    source: { type: String, enum: ['IOT', 'SIMULATED', 'MANUAL', 'SEEDED'], default: 'MANUAL' },
    sensorDevice: { type: mongoose.Schema.Types.ObjectId, ref: 'SensorDevice' },
    recordedAt: { type: Date, default: Date.now, index: true },
    notes: { type: String, default: '' },
  },
  { timestamps: true, collection: 'soilReadings' }
);

soilReadingSchema.index({ zone: 1, recordedAt: -1 });

module.exports = mongoose.model('SoilReading', soilReadingSchema);
