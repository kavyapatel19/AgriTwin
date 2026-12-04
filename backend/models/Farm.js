const mongoose = require('mongoose');

const farmSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedExperts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    name: { type: String, required: true, trim: true, maxlength: 140 },
    location: { type: String, required: true, trim: true },
    coordinates: {
      lat: { type: Number, default: 22.3039 },
      lng: { type: Number, default: 70.8022 },
    },
    totalArea: { type: Number, required: true, min: 0.1 },
    areaUnit: { type: String, enum: ['acres', 'hectares'], default: 'acres' },
    soilType: {
      type: String,
      enum: ['Loamy', 'Clay', 'Sandy', 'Black Cotton', 'Alluvial', 'Red Loam', 'Silty'],
      default: 'Loamy',
    },
    irrigationMethod: {
      type: String,
      enum: ['Drip', 'Sprinkler', 'Flood', 'Furrow', 'Pivot', 'Rainfed'],
      default: 'Drip',
    },
    description: { type: String, trim: true, default: '' },
    imageUrl: { type: String, default: '' },
    waterTankCapacityLiters: { type: Number, default: 50000, min: 0 },
    waterTankLevelPct: { type: Number, default: 78, min: 0, max: 100 },
    lastTwinSyncAt: { type: Date, default: Date.now },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, collection: 'farms' }
);

farmSchema.index({ owner: 1, isDeleted: 1 });

module.exports = mongoose.model('Farm', farmSchema);
