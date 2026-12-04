const mongoose = require('mongoose');

const simulationSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    scenarioType: {
      type: String,
      enum: [
        'increase_irrigation',
        'decrease_irrigation',
        'increase_temperature',
        'decrease_rainfall',
        'change_soil_moisture',
        'change_fertilizer',
        'change_crop_variety',
        'change_planting_date',
        'compare_irrigation_schedules',
        'custom_what_if',
      ],
      required: true,
    },
    isSimulated: { type: Boolean, default: true, immutable: true },
    parameters: {
      irrigationDeltaPct: { type: Number, default: 0 },
      temperatureDeltaC: { type: Number, default: 0 },
      rainfallDeltaPct: { type: Number, default: 0 },
      targetSoilMoisture: { type: Number },
      fertilizerDeltaPct: { type: Number, default: 0 },
      cropVarietyName: { type: String },
      plantingDateShiftDays: { type: Number, default: 0 },
      irrigationScheduleFrequencyDays: { type: Number, default: 3 },
      horizonDays: { type: Number, default: 14 },
    },
    baseline: {
      soilMoisture: Number,
      temperature: Number,
      waterConsumptionLiters: Number,
      cropStressRiskPct: Number,
      estimatedYieldTons: Number,
      resourceEfficiencyPct: Number,
      cropHealthScore: Number,
    },
    simulated: {
      soilMoisture: Number,
      temperature: Number,
      waterConsumptionLiters: Number,
      cropStressRiskPct: Number,
      estimatedYieldTons: Number,
      resourceEfficiencyPct: Number,
      cropHealthScore: Number,
      dailyProjection: [
        {
          day: Number,
          baselineMoisture: Number,
          simulatedMoisture: Number,
          baselineStress: Number,
          simulatedStress: Number,
        },
      ],
    },
    assumptions: [{ type: String }],
    recommendedActions: [{ type: String }],
    summary: { type: String, default: '' },
  },
  { timestamps: true, collection: 'simulations' }
);

simulationSchema.index({ owner: 1, createdAt: -1 });

module.exports = mongoose.model('Simulation', simulationSchema);
