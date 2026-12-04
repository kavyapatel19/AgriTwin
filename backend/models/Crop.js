const mongoose = require('mongoose');

const cropSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    variety: { type: mongoose.Schema.Types.ObjectId, ref: 'CropVariety' },
    name: { type: String, required: true, trim: true },
    varietyName: { type: String, trim: true, default: 'Standard' },
    category: { type: String, trim: true, default: 'Field Crop' },
    plantingDate: { type: Date, required: true },
    expectedHarvestDate: { type: Date },
    actualHarvestDate: { type: Date },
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
      default: 'Seedling',
    },
    healthScore: { type: Number, default: 85, min: 0, max: 100 },
    healthStatus: { type: String, enum: ['Healthy', 'Moderate Stress', 'Critical'], default: 'Healthy' },
    notes: { type: String, default: '' },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, collection: 'crops' }
);

module.exports = mongoose.model('Crop', cropSchema);
