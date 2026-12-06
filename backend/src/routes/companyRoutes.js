const express = require('express');
const authenticate = require('../middleware/authenticate');
const { requirePermission } = require('../middleware/requireRole');
const controller = require('../controllers/companyController');

const router = express.Router();

router.get('/me', authenticate, requirePermission('company:configure'), controller.get);
router.patch('/me', authenticate, requirePermission('company:configure'), controller.update);

module.exports = router;
