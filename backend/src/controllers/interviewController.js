const service = require('../services/interviewService');

async function schedule(req, res, next) {
  try {
    const interview = await service.scheduleInterview(
      { ...req.body, applicationId: Number(req.params.applicationId) },
      req.user
    );
    res.status(201).json({ success: true, data: interview });
  } catch (error) {
    next(error);
  }
}

async function list(req, res, next) {
  try {
    const interviews = await service.getInterviewsByApplication(
      Number(req.params.applicationId), req.user
    );
    res.json({ success: true, data: interviews });
  } catch (error) {
    next(error);
  }
}

async function get(req, res, next) {
  try {
    const interview = await service.getInterview(Number(req.params.id), req.user);
    res.json({ success: true, data: interview });
  } catch (error) {
    next(error);
  }
}

async function reschedule(req, res, next) {
  try {
    const interview = await service.rescheduleInterview(
      Number(req.params.id), req.body.scheduledAt, req.body.meetingUrl, req.user
    );
    res.json({ success: true, data: interview });
  } catch (error) {
    next(error);
  }
}

async function cancel(req, res, next) {
  try {
    const interview = await service.cancelInterview(Number(req.params.id), req.user, req.body.reason);
    res.json({ success: true, data: interview });
  } catch (error) {
    next(error);
  }
}

async function history(req, res, next) {
  try {
    const result = await service.getRescheduleHistory(req.params.id, req.user);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

async function submitFeedback(req, res, next) {
  try {
    const feedback = await service.submitFeedback(
      Number(req.params.id), req.body, req.user
    );
    res.status(201).json({ success: true, data: feedback });
  } catch (error) {
    next(error);
  }
}

async function listFeedback(req, res, next) {
  try {
    const feedback = await service.getFeedback(Number(req.params.id), req.user);
    res.json({ success: true, data: feedback });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  history, schedule, list, get, reschedule, cancel, submitFeedback, listFeedback };


