const analyticsService = require("../services/analyticsService");

const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const getDashboard = wrap(async (req, res) => {
  const dashboard = await analyticsService.getDashboard(req.query, req.user);
  res.json({ dashboard });
});

const overview = wrap(async (req, res) => {
  const analytics = await analyticsService.getOverview(req.user, req.query.range);
  res.json({ analytics });
});

module.exports = { getDashboard, overview };
