const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', index: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone', index: true },
    type: {
      type: String,
      enum: [
        'low_moisture',
        'high_temperature',
        'crop_stress',
        'disease_risk',
        'water_shortage',
        'sensor_disconnection',
        'weather_warning',
        'irrigation_reminder',
        'expert_review',
        'system',
      ],
      required: true,
    },
    severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'info', index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    conditionKey: { type: String, index: true },
    isRead: { type: Boolean, default: false, index: true },
    resolved: { type: Boolean, default: false, index: true },
    resolvedAt: { type: Date },
  },
  { timestamps: true, collection: 'notifications' }
);

notificationSchema.index({ user: 1, conditionKey: 1, resolved: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
