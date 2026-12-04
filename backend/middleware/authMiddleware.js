const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Farm = require('../models/Farm');
const { sendError } = require('../utils/apiResponse');

const protect = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (!token) {
      return sendError(res, 'Not authorized: authentication token required', 401);
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user || user.isDeleted || !user.isActive) {
      return sendError(res, 'Account is inactive or no longer exists', 401);
    }

    req.user = user;
    next();
  } catch (err) {
    return sendError(res, 'Invalid or expired authentication token', 401);
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return sendError(res, `Access denied for role '${req.user?.role || 'unknown'}'`, 403);
  }
  next();
};

const checkFarmOwnershipOrAccess = async (user, farmId) => {
  const farm = await Farm.findOne({ _id: farmId, isDeleted: false });
  if (!farm) return { allowed: false, status: 404, message: 'Farm not found', farm: null };

  if (user.role === 'admin') return { allowed: true, farm };
  if (user.role === 'farmer' && String(farm.owner) === String(user._id)) {
    return { allowed: true, farm };
  }
  if (user.role === 'expert') {
    const isAssigned =
      farm.assignedExperts.some((id) => String(id) === String(user._id)) ||
      (user.assignedFarms || []).some((id) => String(id) === String(farm._id));
    if (isAssigned) return { allowed: true, farm };
  }
  return { allowed: false, status: 403, message: 'You do not have access to this farm', farm: null };
};

module.exports = { protect, authorize, checkFarmOwnershipOrAccess };
