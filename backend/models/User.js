const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: ['farmer', 'expert', 'admin'], default: 'farmer', index: true },
    phone: { type: String, trim: true, default: '' },
    location: { type: String, trim: true, default: '' },
    specialization: { type: String, trim: true, default: '' },
    avatar: { type: String, default: '' },
    isActive: { type: Boolean, default: true, index: true },
    isDeleted: { type: Boolean, default: false },
    assignedFarms: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Farm' }],
    notificationPreferences: {
      lowMoisture: { type: Boolean, default: true },
      highTemp: { type: Boolean, default: true },
      diseaseRisk: { type: Boolean, default: true },
      irrigationReminder: { type: Boolean, default: true },
      sensorOffline: { type: Boolean, default: true },
      weatherAlert: { type: Boolean, default: true },
    },
    resetPasswordToken: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },
    lastLoginAt: { type: Date },
  },
  { timestamps: true, collection: 'users' }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
