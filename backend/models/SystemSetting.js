const mongoose = require('mongoose');

const systemSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    soilTypes: {
      type: [String],
      default: ['Loamy', 'Clay', 'Sandy', 'Black Cotton', 'Alluvial', 'Red Loam', 'Silty'],
    },
    cropCategories: {
      type: [String],
      default: ['Cereal', 'Cash Crop', 'Oilseed', 'Vegetable', 'Pulse', 'Fruit'],
    },
    cropStages: {
      type: [String],
      default: [
        'Germination',
        'Seedling',
        'Vegetative growth',
        'Flowering',
        'Fruit or grain development',
        'Harvesting',
      ],
    },
    thresholds: {
      lowSoilMoisturePct: { type: Number, default: 32 },
      criticalSoilMoisturePct: { type: Number, default: 22 },
      highTemperatureC: { type: Number, default: 37 },
      lowCropHealthScore: { type: Number, default: 65 },
      sensorOfflineMinutes: { type: Number, default: 15 },
      waterTankLowPct: { type: Number, default: 20 },
    },
    aiModels: [
      {
        name: String,
        key: String,
        version: String,
        engine: String,
        status: { type: String, enum: ['active', 'fallback', 'unavailable'], default: 'active' },
        notes: String,
        validatedMetrics: {
          metricName: String,
          metricValue: String,
          evaluationNote: String,
        },
      },
    ],
    notificationsEnabled: { type: Boolean, default: true },
    simulatorDefaultIntervalSec: { type: Number, default: 8 },
  },
  { timestamps: true, collection: 'systemSettings' }
);

module.exports = mongoose.model('SystemSetting', systemSettingSchema);
