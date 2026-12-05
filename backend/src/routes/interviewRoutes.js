const express = require('express');
const authenticate = require('../middleware/authenticate');
const { requirePermission } = require('../middleware/requireRole');
const controller = require('../controllers/interviewController');

const router = express.Router();

router.post('/applications/:applicationId/interviews',
  authenticate, requirePermission('interview:manage'), controller.schedule);

router.get('/applications/:applicationId/interviews',
  authenticate, controller.list);

router.get('/interviews/:id', authenticate, controller.get);
router.get('/interviews/:id/history', authenticate, controller.history);

router.patch('/interviews/:id/reschedule',
  authenticate, requirePermission('interview:manage'), controller.reschedule);

router.patch('/interviews/:id/cancel',
  authenticate, requirePermission('interview:manage'), controller.cancel);

router.post('/interviews/:id/feedback',
  authenticate, requirePermission('interview:feedback'), controller.submitFeedback);

router.get('/interviews/:id/feedback',
  authenticate, requirePermission('interview:feedback'), controller.listFeedback);

module.exports = router;
