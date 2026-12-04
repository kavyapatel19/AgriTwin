const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farm: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm' },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmZone' },
    title: { type: String, default: 'Farm Assistant Session' },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'conversations' }
);

module.exports = mongoose.model('Conversation', conversationSchema);
