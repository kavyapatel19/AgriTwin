const mongoose = require('mongoose');

const cropActivitySchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone', required: true, index: true },
    crop: { type: mongoose.Schema.Types.ObjectId, ref: 'Crop', required: true, index: true },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    activityType: {
      type: String,
      enum: ['Planting', 'Irrigation', 'Fertilization', 'Weeding', 'Pest Control', 'Pruning', 'Scouting', 'Harvesting'],
      required: true,
    },
    description: { type: String, required: true },
    quantity: { type: String, default: '' },
    cost: { type: Number, default: 0 },
    activityDate: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true, collection: 'cropActivities' }
);

module.exports = mongoose.model('CropActivity', cropActivitySchema);
