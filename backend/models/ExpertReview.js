const mongoose = require('mongoose');

const expertReviewSchema = new mongoose.Schema(
  {
    expert: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farmer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone' },
    targetType: { type: String, enum: ['disease_report', 'prediction', 'farm_consultation'], required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId },
    decision: { type: String, enum: ['approved', 'verified', 'rejected', 'corrected', 'advised'], required: true },
    correctedDiagnosis: { type: String, default: '' },
    notes: { type: String, required: true },
    recommendationText: { type: String, default: '' },
  },
  { timestamps: true, collection: 'expertReviews' }
);

module.exports = mongoose.model('ExpertReview', expertReviewSchema);
