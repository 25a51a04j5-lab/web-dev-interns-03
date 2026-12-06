const express = require("express");
const authenticate = require("../middleware/authenticate");
const { requirePermission } = require("../middleware/requireRole");
const controller = require("../controllers/analyticsController");

const router = express.Router();

router.get("/", authenticate, requirePermission("analytics:view"), controller.getDashboard);
router.get("/overview", authenticate, requirePermission("analytics:view"), controller.overview);

module.exports = router;
