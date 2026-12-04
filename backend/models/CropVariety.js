const mongoose = require('mongoose');

const cropVarietySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    varietyCode: { type: String, trim: true, default: '' },
    optimalMoistureMin: { type: Number, default: 40 },
    optimalMoistureMax: { type: Number, default: 70 },
    optimalTempMin: { type: Number, default: 18 },
    optimalTempMax: { type: Number, default: 34 },
    optimalPHMin: { type: Number, default: 6.0 },
    optimalPHMax: { type: Number, default: 7.5 },
    npkRequirement: {
      nitrogen: { type: Number, default: 80 },
      phosphorus: { type: Number, default: 45 },
      potassium: { type: Number, default: 60 },
    },
    waterRequirementMmPerDay: { type: Number, default: 5.5 },
    growthDurationDays: { type: Number, default: 120 },
    baselineYieldTonsPerAcre: { type: Number, default: 2.2 },
    description: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'cropVarieties' }
);

module.exports = mongoose.model('CropVariety', cropVarietySchema);
