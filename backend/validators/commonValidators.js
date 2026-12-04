const { validationResult, body } = require('express-validator');
const { sendError } = require('../utils/apiResponse');

const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return sendError(
      res,
      errors.array()[0].msg,
      400,
      errors.array().map((e) => ({ field: e.path, message: e.msg }))
    );
  }
  next();
};

const registerValidator = [
  body('name').trim().notEmpty().withMessage('Full name is required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').optional().isIn(['farmer', 'expert']).withMessage('Public registration allows farmer or expert roles'),
];

const loginValidator = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
];

const farmValidator = [
  body('name').trim().notEmpty().withMessage('Farm name is required'),
  body('location').trim().notEmpty().withMessage('Location is required'),
  body('totalArea').isFloat({ min: 0.1 }).withMessage('Total area must be greater than 0'),
];

const zoneValidator = [
  body('name').trim().notEmpty().withMessage('Zone name is required'),
  body('area').isFloat({ min: 0.1 }).withMessage('Zone area must be greater than 0'),
];

module.exports = {
  validateRequest,
  registerValidator,
  loginValidator,
  farmValidator,
  zoneValidator,
};
