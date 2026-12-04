const mongoose = require('mongoose');

const diseaseReportSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone', required: true, index: true },
    crop: { type: mongoose.Schema.Types.ObjectId, ref: 'Crop' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    imageUrl: { type: String, required: true },
    originalFilename: { type: String, default: '' },
    analysisStatus: {
      type: String,
      enum: ['completed', 'inconclusive', 'model_unavailable'],
      default: 'completed',
    },
    predictedCondition: { type: String, required: true },
    diseaseName: { type: String, default: 'None' },
    confidence: { type: Number, min: 0, max: 1, default: null },
    severity: { type: String, enum: ['None', 'Mild', 'Moderate', 'Severe', 'Inconclusive', 'Unavailable'], default: 'None' },
    symptoms: [{ type: String }],
    suggestedNextSteps: [{ type: String }],
    modelInfo: {
      engine: { type: String, default: 'tfjs-leaf-spectral-analyzer' },
      version: { type: String, default: '1.0.0' },
      note: { type: String, default: '' },
    },
    imageMetrics: {
      greenRatio: Number,
      yellowSpotRatio: Number,
      brownLesionRatio: Number,
      brightness: Number,
    },
    expertReviewStatus: { type: String, enum: ['pending', 'verified', 'corrected', 'rejected'], default: 'pending' },
    expertCorrectedDisease: { type: String, default: '' },
    expertNotes: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
  },
  { timestamps: true, collection: 'diseaseReports' }
);

module.exports = mongoose.model('DiseaseReport', diseaseReportSchema);
