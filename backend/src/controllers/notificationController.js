const notificationService = require('../services/notificationService');

async function listMine(req, res, next) {
  try {
    const data = await notificationService.listForUser(req.user);
    res.json({ success: true, count: data.length, data });
  } catch (error) {
    next(error);
  }
}

module.exports = { listMine };
