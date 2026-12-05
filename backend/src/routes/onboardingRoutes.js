const express = require('express');
const authenticate = require('../middleware/authenticate');
const { requirePermission } = require('../middleware/requireRole');
const controller = require('../controllers/onboardingController');

const router = express.Router();

router.get('/applications/:applicationId/onboarding-tasks',
  authenticate, controller.list);
router.post('/applications/:applicationId/onboarding-tasks',
  authenticate, requirePermission('onboarding:manage'), controller.create);
router.patch('/onboarding-tasks/:id',
  authenticate, requirePermission('onboarding:manage'), controller.update);
router.patch('/onboarding-tasks/:id/complete',
  authenticate, requirePermission('application:view-own'), controller.complete);

module.exports = router;
