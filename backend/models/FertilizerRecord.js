const mongoose = require('mongoose');

const fertilizerRecordSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    fertilizerName: { type: String, required: true, trim: true },
    type: { type: String, enum: ['Nitrogenous', 'Phosphatic', 'Potassic', 'NPK Complex', 'Organic', 'Micronutrient'], default: 'NPK Complex' },
    npkRatio: { type: String, default: '19-19-19' },
    quantityKg: { type: Number, required: true, min: 0.1 },
    applicationMethod: { type: String, enum: ['Broadcast', 'Fertigation', 'Foliar Spray', 'Side Dressing'], default: 'Fertigation' },
    appliedAt: { type: Date, default: Date.now, index: true },
    notes: { type: String, default: '' },
  },
  { timestamps: true, collection: 'fertilizerRecords' }
);

module.exports = mongoose.model('FertilizerRecord', fertilizerRecordSchema);
