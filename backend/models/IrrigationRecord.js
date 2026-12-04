const mongoose = require('mongoose');

const irrigationRecordSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    method: { type: String, enum: ['Drip', 'Sprinkler', 'Flood', 'Furrow', 'Pivot'], default: 'Drip' },
    waterVolumeLiters: { type: Number, required: true, min: 0 },
    durationMinutes: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['Scheduled', 'Approved', 'Completed', 'Cancelled'], default: 'Completed' },
    scheduledFor: { type: Date },
    executedAt: { type: Date, default: Date.now, index: true },
    moistureBefore: { type: Number },
    moistureAfter: { type: Number },
    efficiencyScore: { type: Number, min: 0, max: 100, default: 85 },
    approvedByFarmer: { type: Boolean, default: true },
    triggerSource: { type: String, enum: ['MANUAL', 'AI_RECOMMENDED_APPROVED', 'SCHEDULED'], default: 'MANUAL' },
    notes: { type: String, default: '' },
  },
  { timestamps: true, collection: 'irrigationRecords' }
);

module.exports = mongoose.model('IrrigationRecord', irrigationRecordSchema);
