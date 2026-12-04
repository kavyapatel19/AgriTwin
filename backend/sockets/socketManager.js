const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Farm = require('../models/Farm');

function setupSockets(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) return next(); // allow unauthenticated handshake, reject privileged room joins
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id role email assignedFarms');
      if (user) socket.user = user;
      return next();
    } catch (err) {
      return next();
    }
  });

  io.on('connection', (socket) => {
    if (socket.user) {
      socket.join(`user:${socket.user._id}`);
    }

    socket.on('join:farm', async (farmId) => {
      if (!socket.user || !farmId) return;
      if (socket.user.role === 'admin') {
        socket.join(`farm:${farmId}`);
        return;
      }
      const farm = await Farm.findById(farmId).select('owner assignedExperts');
      if (!farm) return;
      const isOwner = String(farm.owner) === String(socket.user._id);
      const isExpert =
        socket.user.role === 'expert' &&
        (farm.assignedExperts.some((id) => String(id) === String(socket.user._id)) ||
          (socket.user.assignedFarms || []).some((id) => String(id) === String(farmId)));
      if (isOwner || isExpert) {
        socket.join(`farm:${farmId}`);
      }
    });

    socket.on('leave:farm', (farmId) => {
      if (farmId) socket.leave(`farm:${farmId}`);
    });
  });
}

module.exports = { setupSockets };
