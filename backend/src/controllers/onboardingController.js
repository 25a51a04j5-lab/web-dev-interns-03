const service = require('../services/onboardingService');

async function list(req, res, next) {
  try {
    const data = await service.listTasks(Number(req.params.applicationId), req.user);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function create(req, res, next) {
  try {
    const data = await service.createTask(Number(req.params.applicationId), req.body, req.user);
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function update(req, res, next) {
  try {
    const data = await service.updateTask(Number(req.params.id), req.body, req.user);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function complete(req, res, next) {
  try {
    const data = await service.completeTask(Number(req.params.id), req.user);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

module.exports = { list, create, update, complete };
