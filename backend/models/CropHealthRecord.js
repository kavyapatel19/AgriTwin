const mongoose = require('mongoose');

const cropHealthRecordSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone', required: true, index: true },
    crop: { type: mongoose.Schema.Types.ObjectId, ref: 'Crop', index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    healthScore: { type: Number, required: true, min: 0, max: 100 },
    ndviEstimate: { type: Number, min: -1, max: 1, default: 0.72 },
    chlorophyllIndex: { type: Number, min: 0, max: 100, default: 68 },
    stressLevel: { type: String, enum: ['None', 'Mild', 'Moderate', 'Severe'], default: 'None' },
    stressFactors: [{ type: String }],
    observations: { type: String, default: '' },
    source: { type: String, enum: ['IOT', 'SIMULATED', 'MANUAL', 'AI_ANALYSIS', 'SEEDED'], default: 'MANUAL' },
    recordedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true, collection: 'cropHealthRecords' }
);

module.exports = mongoose.model('CropHealthRecord', cropHealthRecordSchema);
