const { sendError } = require('../utils/apiResponse');

const notFound = (req, res, next) => {
  sendError(res, `Route not found: ${req.originalUrl}`, 404);
};

const errorHandler = (err, req, res, next) => {
  console.error(`[Error] ${req.method} ${req.originalUrl}:`, err.message);

  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => e.message);
    return sendError(res, details[0] || 'Validation failed', 400, details);
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return sendError(res, `Duplicate value for ${field}`, 409);
  }
  if (err.name === 'CastError') {
    return sendError(res, `Invalid identifier format for ${err.path}`, 400);
  }
  if (err.name === 'MulterError') {
    return sendError(res, `Upload error: ${err.message}`, 400);
  }
  if (err.message && err.message.includes('Invalid file type')) {
    return sendError(res, err.message, 400);
  }

  return sendError(res, err.message || 'Internal server error', err.statusCode || 500);
};

module.exports = { notFound, errorHandler };
