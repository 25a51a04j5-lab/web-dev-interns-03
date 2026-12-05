const service = require('../services/analyticsService');

async function overview(req, res, next) {
  try {
    const analytics = await service.getOverview(
      req.user,
      req.query.range,
      new Date(),
      req.query
    );
    res.json({ analytics });
  } catch (error) {
    next(error);
  }
}

module.exports = { overview };
