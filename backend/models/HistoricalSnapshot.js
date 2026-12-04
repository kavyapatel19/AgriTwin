const mongoose = require('mongoose');

const historicalSnapshotSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    snapshotDate: { type: Date, required: true, index: true },
    weatherSummary: {
      temperature: Number,
      humidity: Number,
      rainfallMm: Number,
      condition: String,
    },
    zoneStates: [
      {
        zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone' },
        zoneName: String,
        cropType: String,
        growthStage: String,
        soilMoisture: Number,
        soilTemperature: Number,
        soilPH: Number,
        nitrogen: Number,
        phosphorus: Number,
        potassium: Number,
        cropHealthScore: Number,
        riskLevel: String,
        irrigationLiters: Number,
      },
    ],
    source: { type: String, enum: ['CRON_DAILY', 'SENSOR_AGGREGATION', 'SEEDED'], default: 'CRON_DAILY' },
  },
  { timestamps: true, collection: 'historicalSnapshots' }
);

historicalSnapshotSchema.index({ farm: 1, snapshotDate: -1 });

module.exports = mongoose.model('HistoricalSnapshot', historicalSnapshotSchema);
