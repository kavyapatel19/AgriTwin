const mongoose = require('mongoose');

const farmZoneSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true, default: 'Z1' },
    area: { type: Number, required: true, min: 0.1 },
    cropType: { type: String, trim: true, default: 'Unassigned' },
    soilType: {
      type: String,
      enum: ['Loamy', 'Clay', 'Sandy', 'Black Cotton', 'Alluvial', 'Red Loam', 'Silty'],
      default: 'Loamy',
    },
    plantingDate: { type: Date },
    growthStage: {
      type: String,
      enum: [
        'Germination',
        'Seedling',
        'Vegetative growth',
        'Flowering',
        'Fruit or grain development',
        'Harvesting',
      ],
      default: 'Vegetative growth',
    },
    irrigationConfig: {
      method: { type: String, default: 'Drip' },
      valveOpen: { type: Boolean, default: false },
      targetMoisturePct: { type: Number, default: 55, min: 10, max: 95 },
      flowRateLpm: { type: Number, default: 45, min: 0 },
      autoScheduleEnabled: { type: Boolean, default: false },
    },
    twinState: {
      soilMoisture: { type: Number, default: 48, min: 0, max: 100 },
      soilTemperature: { type: Number, default: 26 },
      airTemperature: { type: Number, default: 29 },
      humidity: { type: Number, default: 58 },
      soilPH: { type: Number, default: 6.7 },
      nitrogen: { type: Number, default: 62 },
      phosphorus: { type: Number, default: 44 },
      potassium: { type: Number, default: 58 },
      cropHealthScore: { type: Number, default: 84, min: 0, max: 100 },
      riskLevel: { type: String, enum: ['low', 'moderate', 'high'], default: 'low' },
      dataSource: { type: String, enum: ['IOT', 'SIMULATED', 'MANUAL', 'SEEDED'], default: 'SEEDED' },
      lastSyncedAt: { type: Date, default: Date.now },
    },
    layout3D: {
      positionX: { type: Number, default: 0 },
      positionZ: { type: Number, default: 0 },
      width: { type: Number, default: 8 },
      depth: { type: Number, default: 8 },
    },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, collection: 'farmZones' }
);

farmZoneSchema.index({ farm: 1, isDeleted: 1 });

module.exports = mongoose.model('FarmZone', farmZoneSchema);
