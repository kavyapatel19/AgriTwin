const mongoose = require('mongoose');

const weatherRecordSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    temperature: { type: Number, required: true },
    feelsLike: { type: Number },
    humidity: { type: Number, required: true, min: 0, max: 100 },
    rainfallMm: { type: Number, default: 0, min: 0 },
    windSpeedKmh: { type: Number, default: 0, min: 0 },
    pressureHpa: { type: Number, default: 1012 },
    condition: { type: String, default: 'Clear' },
    description: { type: String, default: '' },
    uvIndex: { type: Number, default: 5 },
    severeWarning: { type: String, default: '' },
    source: { type: String, enum: ['OPENWEATHER', 'HISTORICAL_IMPORT', 'MANUAL', 'SEEDED'], default: 'SEEDED' },
    recordedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true, collection: 'weatherRecords' }
);

weatherRecordSchema.index({ farm: 1, recordedAt: -1 });

module.exports = mongoose.model('WeatherRecord', weatherRecordSchema);
