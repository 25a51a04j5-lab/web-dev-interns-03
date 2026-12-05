const service = require('../services/offerService');

async function create(req, res, next) {
  try {
    const offer = await service.createOffer(
      Number(req.params.applicationId), req.body, req.user
    );
    res.status(201).json({ success: true, data: offer });
  } catch (error) {
    next(error);
  }
}

async function issue(req, res, next) {
  try {
    const offer = await service.issueOffer(Number(req.params.id), req.user);
    res.json({ success: true, data: offer });
  } catch (error) {
    next(error);
  }
}

async function get(req, res, next) {
  try {
    const offer = await service.getOffer(Number(req.params.id), req.user);
    res.json({ success: true, data: offer });
  } catch (error) {
    next(error);
  }
}

async function list(req, res, next) {
  try {
    const offers = await service.getOffersByApplication(
      Number(req.params.applicationId), req.user
    );
    res.json({ success: true, data: offers });
  } catch (error) {
    next(error);
  }
}

async function respond(req, res, next) {
  try {
    const offer = await service.respondToOffer(
      Number(req.params.id), req.body.status, req.user, req.body.responseNote
    );
    res.json({ success: true, data: offer });
  } catch (error) {
    next(error);
  }
}

module.exports = { create, issue, get, list, respond };
