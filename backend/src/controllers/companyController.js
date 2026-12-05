const service = require('../services/companyService');

async function get(req, res, next) {
  try {
    res.json({ company: await service.getCompany(req.user) });
  } catch (error) {
    next(error);
  }
}

async function update(req, res, next) {
  try {
    res.json({ company: await service.updateCompany(req.body, req.user) });
  } catch (error) {
    next(error);
  }
}

module.exports = { get, update };
