
const express = require('express');
const authenticate = require('../middleware/authenticate');
const { requirePermission } = require('../middleware/requireRole');
const controller = require('../controllers/analyticsController');

const router = express.Router();

router.get(
  '/',
  authenticate,
  requirePermission('analytics:view'),
  controller.getDashboard
);

module.exports = router;
