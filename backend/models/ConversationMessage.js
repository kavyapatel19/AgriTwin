const mongoose = require('mongoose');

const referencedRecordSchema = new mongoose.Schema(
  {
    label: { type: String },
    type: { type: String },
    id: { type: String },
  },
  { _id: false }
);

const conversationMessageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    sender: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    providerUsed: { type: String, default: 'agritwin-local-context-engine' },
    referencedRecords: [referencedRecordSchema],
  },
  { timestamps: true, collection: 'conversationMessages' }
);

module.exports = mongoose.model('ConversationMessage', conversationMessageSchema);
