const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const { requirePermission } = require('../middleware/requireRole');
const activityLogController = require('../controllers/activityLogController');

router.get(
  '/',
  authenticate,
  requirePermission('system:activity-log'),
  activityLogController.getActivityLogs
);

module.exports = router;
