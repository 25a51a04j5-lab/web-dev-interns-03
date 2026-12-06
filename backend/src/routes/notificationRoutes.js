const express = require('express');
const authenticate = require('../middleware/authenticate');
const controller = require('../controllers/notificationController');

const router = express.Router();

router.get('/mine', authenticate, controller.listMine);

module.exports = router;
