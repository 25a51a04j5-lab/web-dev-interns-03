const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/requireRole');
const activityLogController = require('../controllers/activityLogController');

router.get(
  '/',
  authenticate,
  requireRole('ADMIN', 'HR'),
  activityLogController.getActivityLogs
);

module.exports = router;
