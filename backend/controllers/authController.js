const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { logAudit } = require('../utils/auditLogger');

const generateToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
  location: user.location,
  specialization: user.specialization,
  avatar: user.avatar,
  isActive: user.isActive,
  assignedFarms: user.assignedFarms,
  notificationPreferences: user.notificationPreferences,
  lastLoginAt: user.lastLoginAt,
  createdAt: user.createdAt,
});

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, role = 'farmer', phone, location, specialization } = req.body;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return sendError(res, 'An account with this email already exists', 409);

    const safeRole = ['farmer', 'expert'].includes(role) ? role : 'farmer';
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      role: safeRole,
      phone,
      location,
      specialization: safeRole === 'expert' ? specialization || 'Agronomy' : '',
      lastLoginAt: new Date(),
    });

    const token = generateToken(user);
    await logAudit({ actor: user, action: 'USER_REGISTER', resourceType: 'User', resourceId: user._id, req });
    return sendSuccess(res, { token, user: sanitizeUser(user) }, 'Registration successful', 201);
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase(), isDeleted: false }).select('+password');
    if (!user) return sendError(res, 'Invalid email or password', 401);
    if (!user.isActive) return sendError(res, 'Account has been deactivated by an administrator', 403);

    const match = await user.comparePassword(password);
    if (!match) return sendError(res, 'Invalid email or password', 401);

    user.lastLoginAt = new Date();
    await user.save();

    const token = generateToken(user);
    await logAudit({ actor: user, action: 'USER_LOGIN', resourceType: 'User', resourceId: user._id, req });
    return sendSuccess(res, { token, user: sanitizeUser(user) }, 'Login successful');
  } catch (err) {
    next(err);
  }
};

exports.logout = async (req, res) => {
  await logAudit({ req, action: 'USER_LOGOUT', resourceType: 'User', resourceId: req.user?._id });
  return sendSuccess(res, null, 'Logged out successfully');
};

exports.getMe = async (req, res) => {
  return sendSuccess(res, { user: sanitizeUser(req.user) });
};

exports.updateProfile = async (req, res, next) => {
  try {
    const allowedFields = ['name', 'phone', 'location', 'specialization', 'notificationPreferences'];
    const updates = {};
    allowedFields.forEach((f) => {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    });

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    await logAudit({ req, action: 'UPDATE_PROFILE', resourceType: 'User', resourceId: req.user._id });
    return sendSuccess(res, { user: sanitizeUser(user) }, 'Profile updated');
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return sendError(res, 'Provide currentPassword and newPassword (min 6 characters)', 400);
    }
    const user = await User.findById(req.user._id).select('+password');
    const valid = await user.comparePassword(currentPassword);
    if (!valid) return sendError(res, 'Current password is incorrect', 400);

    user.password = newPassword;
    await user.save();
    await logAudit({ req, action: 'CHANGE_PASSWORD', resourceType: 'User', resourceId: user._id });
    return sendSuccess(res, null, 'Password updated successfully');
  } catch (err) {
    next(err);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return sendError(res, 'Email is required', 400);
    const user = await User.findOne({ email: email.toLowerCase(), isDeleted: false });
    if (!user) {
      return sendSuccess(res, { resetInitiated: true }, 'If an account matches that email, a reset token has been generated.');
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    await logAudit({ actor: user, action: 'FORGOT_PASSWORD', resourceType: 'User', resourceId: user._id, req });

    // In development mode, return resetToken for local testing without external SMTP
    const devPayload = process.env.NODE_ENV !== 'production' ? { devResetToken: rawToken } : {};
    return sendSuccess(
      res,
      { resetInitiated: true, ...devPayload },
      'Password reset instructions generated (check devResetToken in non-production environments).'
    );
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword || newPassword.length < 6) {
      return sendError(res, 'Valid reset token and newPassword (min 6 chars) are required', 400);
    }

    const hashed = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashed,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+password');

    if (!user) return sendError(res, 'Reset token is invalid or expired', 400);

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    await logAudit({ actor: user, action: 'RESET_PASSWORD', resourceType: 'User', resourceId: user._id, req });
    return sendSuccess(res, null, 'Password reset successful. You may now log in.');
  } catch (err) {
    next(err);
  }
};
