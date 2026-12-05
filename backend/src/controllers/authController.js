const authService = require('../services/authService');
const userRepository = require('../repositories/userRepository');
const AppError = require('../utils/AppError');
const {
  validateRegister,
  validateLogin,
  validateStaffCreate,
} = require('../validators/authValidators');

// Small wrapper so thrown/rejected errors reach the central error handler.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const register = wrap(async (req, res) => {
  const data = validateRegister(req.body);
  const result = await authService.registerCandidate(data);
  res.status(201).json(result);
});

const login = wrap(async (req, res) => {
  const data = validateLogin(req.body);
  const result = await authService.login(data);
  res.json(result);
});

const me = wrap(async (req, res) => {
  res.json({ user: req.user });
});

const createStaff = wrap(async (req, res) => {
  if (!Number.isInteger(Number(req.user.companyId)) || Number(req.user.companyId) <= 0) {
    throw AppError.forbidden('Administrator must belong to a company');
  }
  const data = validateStaffCreate(req.body);
  const result = await authService.createStaff({ ...data, companyId: req.user.companyId });
  res.status(201).json(result);
});

const listUsers = wrap(async (req, res) => {
  if (!Number.isInteger(Number(req.user.companyId)) || Number(req.user.companyId) <= 0) {
    throw AppError.forbidden('Administrator must belong to a company');
  }
  const users = await userRepository.listStaffByCompany(req.user.companyId);
  res.json({
    users: users.map((user) => ({
      ...authService.toPublicUser(user),
      isActive: Boolean(user.isActive),
      createdAt: user.createdAt,
    })),
  });
});

const updateUserStatus = wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) throw AppError.badRequest('User ID must be a positive integer');
  if (typeof req.body.isActive !== 'boolean') throw AppError.badRequest('isActive must be a boolean');
  if (id === req.user.id && req.body.isActive === false) {
    throw AppError.conflict('You cannot deactivate your own account');
  }
  if (!Number.isInteger(Number(req.user.companyId)) || Number(req.user.companyId) <= 0) {
    throw AppError.forbidden('Administrator must belong to a company');
  }
  const user = await userRepository.findById(id);
  if (!user || Number(user.companyId) !== Number(req.user.companyId)
    || !['ADMIN', 'HR'].includes(user.role)) {
    throw AppError.notFound('Staff account not found');
  }
  await userRepository.setActive(id, req.body.isActive);
  const updated = await userRepository.findById(id);
  res.json({
    user: {
      ...authService.toPublicUser(updated),
      isActive: Boolean(updated.isActive),
      createdAt: updated.createdAt,
    },
  });
});

module.exports = { register, login, me, createStaff, listUsers, updateUserStatus };
