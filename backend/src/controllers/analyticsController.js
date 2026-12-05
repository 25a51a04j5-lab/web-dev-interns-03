
const analyticsService = require('../services/analyticsService');

const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const getDashboard = wrap(async (req, res) => {
  const dashboard = await analyticsService.getDashboard(req.query, req.user);
  res.json({ dashboard });
});

module.exports = { getDashboard };
