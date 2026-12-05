const AppError = require('../utils/AppError');
const interviewRepository = require('../repositories/interviewRepository');
const applicationService = require('./applicationService');
const activityLogService = require('./activityLogService');
const notificationService = require('./notificationService');

async function scheduleInterview(data, actor) {
  if (!data.applicationId || !data.scheduledAt || !actor?.id) {
    throw AppError.badRequest('Application, schedule time and actor are required');
  }

  const application = await applicationService.getVisible(data.applicationId, actor);

  if (!['SCREENING', 'INTERVIEW'].includes(application.stage)) {
    throw AppError.conflict('Application must be in SCREENING or INTERVIEW stage');
  }

  const scheduledAt = new Date(data.scheduledAt);
  if (Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) {
    throw AppError.badRequest('Interview must be scheduled in the future');
  }

  const interviewerId = data.interviewerId || data.interviewer_id;
  const durationMinutes = Number(data.durationMinutes || data.duration_minutes || 60);

  if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 480) {
    throw AppError.badRequest('Interview duration must be between 15 and 480 minutes');
  }
  if (!Number.isInteger(Number(interviewerId))
    || !(await interviewRepository.isHrInterviewer(interviewerId))) {
    throw AppError.badRequest('A valid HR interviewer is required');
  }

  if (await interviewRepository.hasScheduleConflict(interviewerId, scheduledAt, durationMinutes)) {
    throw AppError.conflict('Interviewer already has an overlapping interview');
  }

  if (application.stage === 'SCREENING') {
    await applicationService.changeStage(data.applicationId, 'INTERVIEW', actor);
  }

  const interview = await interviewRepository.create({
    ...data,
    interviewerId: Number(interviewerId),
    scheduledAt,
    durationMinutes,
    scheduledBy: actor.id,
  });

  await activityLogService.logActivity(actor, 'INTERVIEW_SCHEDULED',
    { type: 'INTERVIEW', id: interview.id },
    { applicationId: data.applicationId });
  await notificationService.notify('INTERVIEW_SCHEDULED', { recipientId: application.candidate_id || application.candidateId, scheduledAt: data.scheduledAt, interviewId: interview.id }).catch(() => null);

  return interview;
}

async function getInterviewVisible(id, actor) {
  const interview = await interviewRepository.findById(id);
  if (!interview) throw AppError.notFound('Interview not found');
  await applicationService.getVisible(interview.application_id, actor);
  return interview;
}

async function getInterview(id, actor) {
  const interview = await getInterviewVisible(id, actor);
  if (actor.role !== 'CANDIDATE') return interview;
  return {
    id: interview.id,
    application_id: interview.application_id,
    scheduled_at: interview.scheduled_at,
    duration_minutes: interview.duration_minutes,
    meeting_url: interview.meeting_url,
    status: interview.status,
  };
}

async function getInterviewsByApplication(applicationId, actor) {
  await applicationService.getVisible(applicationId, actor);
  const interviews = await interviewRepository.findByApplicationId(applicationId);
  if (actor.role !== 'CANDIDATE') return interviews;
  return interviews.map((interview) => ({
    id: interview.id,
    application_id: interview.application_id,
    scheduled_at: interview.scheduled_at,
    duration_minutes: interview.duration_minutes,
    meeting_url: interview.meeting_url,
    status: interview.status,
  }));
}

async function rescheduleInterview(id, scheduledAt, meetingUrl, actor) {
  if (!actor?.id) throw AppError.unauthorized();
  const existing = await getInterviewVisible(id, actor);
  const newSchedule = new Date(scheduledAt);
  if (Number.isNaN(newSchedule.getTime()) || newSchedule <= new Date()) {
    throw AppError.badRequest('Interview must be scheduled in the future');
  }
  if (existing.interviewer_id && await interviewRepository.hasScheduleConflict(
    existing.interviewer_id,
    newSchedule,
    existing.duration_minutes || 60,
    id
  )) {
    throw AppError.conflict('Interviewer already has an overlapping interview');
  }

  const updated = await interviewRepository.updateSchedule(id, scheduledAt, meetingUrl);
  if (!updated) throw AppError.conflict('Interview cannot be rescheduled');
  await interviewRepository.createRescheduleHistory({
    interviewId: id,
    changedBy: actor.id,
    previousScheduledAt: existing.scheduled_at,
    newScheduledAt: scheduledAt,
    previousMeetingUrl: existing.meeting_url,
    newMeetingUrl: meetingUrl,
  });
  await activityLogService.logActivity(actor, 'INTERVIEW_RESCHEDULED',
    { type: 'INTERVIEW', id }, { scheduledAt });
  const application = await applicationService.getVisible(existing.application_id, actor);
  await notificationService.notify('INTERVIEW_RESCHEDULED', { recipientId: application.candidate_id || application.candidateId, scheduledAt, interviewId: id }).catch(() => null);
  return updated;
}

async function cancelInterview(id, actor, reason = null) {
  if (!actor?.id) throw AppError.unauthorized();
  if (reason !== null && reason !== undefined
    && (typeof reason !== 'string' || reason.length > 2000)) {
    throw AppError.badRequest('Cancellation reason must be 2000 characters or fewer');
  }
  const existing = await getInterviewVisible(id, actor);
  const interview = await interviewRepository.cancelWithReason(id, reason);

  if (!interview) throw AppError.conflict('Interview cannot be cancelled');

  await activityLogService.logActivity(actor, 'INTERVIEW_CANCELLED',
    { type: 'INTERVIEW', id },
    { applicationId: existing.application_id });
  const application = await applicationService.getVisible(existing.application_id, actor);
  await notificationService.notify('INTERVIEW_CANCELLED', { recipientId: application.candidate_id || application.candidateId, reason, interviewId: id }).catch(() => null);

  return interview;
}

async function getRescheduleHistory(id, actor) {
  await getInterviewVisible(id, actor);
  return interviewRepository.findRescheduleHistory(id);
}

async function submitFeedback(id, data, actor) {
  if (!actor?.id || !['ADMIN', 'HR'].includes(actor.role)) throw AppError.forbidden();
  await getInterviewVisible(id, actor);
  if (typeof data.comments !== 'string' || !data.comments.trim() || data.comments.length > 5000) {
    throw AppError.badRequest('Feedback comments are required and must be 5000 characters or fewer');
  }
  if (data.rating !== undefined && data.rating !== null
    && (!Number.isInteger(Number(data.rating)) || Number(data.rating) < 1 || Number(data.rating) > 5)) {
    throw AppError.badRequest('Feedback rating must be an integer from 1 to 5');
  }
  return interviewRepository.createFeedback({
    interviewId: id,
    submittedBy: actor.id,
    rating: data.rating === undefined || data.rating === null ? null : Number(data.rating),
    comments: data.comments.trim(),
  });
}

async function getFeedback(id, actor) {
  if (!actor?.id || !['ADMIN', 'HR'].includes(actor.role)) throw AppError.forbidden();
  await getInterviewVisible(id, actor);
  return interviewRepository.findFeedback(id);
}

module.exports = {
  getRescheduleHistory,
  scheduleInterview,
  rescheduleInterview,
  cancelInterview,
  getInterview,
  getInterviewsByApplication,
  submitFeedback,
  getFeedback,
};






