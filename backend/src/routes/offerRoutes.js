const express = require('express');
const authenticate = require('../middleware/authenticate');
const { requirePermission } = require('../middleware/requireRole');
const controller = require('../controllers/offerController');

const router = express.Router();

router.post('/applications/:applicationId/offers',
  authenticate, requirePermission('offer:issue'), controller.create);

router.patch('/offers/:id/issue',
  authenticate, requirePermission('offer:issue'), controller.issue);

router.get('/applications/:applicationId/offers',
  authenticate, controller.list);

router.get('/offers/:id', authenticate, controller.get);

router.patch('/offers/:id/respond',
  authenticate, requirePermission('offer:respond-own'), controller.respond);

module.exports = router;
