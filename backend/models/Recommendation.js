const mongoose = require('mongoose');

const recommendationSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone', index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    authoredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    source: { type: String, enum: ['AI_ENGINE', 'RULE_ENGINE', 'EXPERT'], default: 'AI_ENGINE' },
    category: {
      type: String,
      enum: ['Irrigation', 'Fertilization', 'Soil Health', 'Crop Protection', 'Weather Adaptation', 'General'],
      default: 'General',
    },
    priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    reasoning: { type: String, default: '' },
    actionSteps: [{ type: String }],
    status: { type: String, enum: ['active', 'acknowledged', 'implemented', 'dismissed'], default: 'active' },
    implementedAt: { type: Date },
  },
  { timestamps: true, collection: 'recommendations' }
);

module.exports = mongoose.model('Recommendation', recommendationSchema);
