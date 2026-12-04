const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    predictionType: {
      type: String,
      enum: [
        'crop_yield',
        'soil_moisture',
        'crop_health',
        'irrigation_demand',
        'disease_risk',
        'crop_growth',
      ],
      required: true,
      index: true,
    },
    inputData: { type: mongoose.Schema.Types.Mixed, required: true },
    predictedResult: { type: mongoose.Schema.Types.Mixed, required: true },
    confidenceOrRange: { type: String, default: 'Range estimated from input variance' },
    algorithmUsed: { type: String, required: true },
    modelType: { type: String, enum: ['TensorFlow.js', 'Statistical Regression', 'Rule-Based Agronomic'], required: true },
    importantFactors: [{ factor: String, impact: String, detail: String }],
    expertReviewStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    expertNotes: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
  },
  { timestamps: true, collection: 'predictions' }
);

predictionSchema.index({ owner: 1, predictionType: 1, createdAt: -1 });

module.exports = mongoose.model('Prediction', predictionSchema);
