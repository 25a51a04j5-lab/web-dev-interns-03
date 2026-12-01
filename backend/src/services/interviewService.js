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

  if (new Date(data.scheduledAt) <= new Date()) {
    throw AppError.badRequest('Interview must be scheduled in the future');
  }

  if (application.stage === 'SCREENING') {
    await applicationService.changeStage(data.applicationId, 'INTERVIEW', actor);
  }

  const interviewerId = data.interviewerId || data.interviewer_id;
  const durationMinutes = data.durationMinutes || data.duration_minutes || 60;

  if (!interviewerId || !(await interviewRepository.isHrInterviewer(interviewerId))) {
    throw AppError.badRequest('A valid HR interviewer is required');
  }

  if (await interviewRepository.hasScheduleConflict(interviewerId, data.scheduledAt, durationMinutes)) {
    throw AppError.conflict('Interviewer already has an overlapping interview');
  }

  const interview = await interviewRepository.create({
    ...data,
    interviewerId,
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
  return getInterviewVisible(id, actor);
}

async function getInterviewsByApplication(applicationId, actor) {
  await applicationService.getVisible(applicationId, actor);
  return interviewRepository.findByApplicationId(applicationId);
}

async function rescheduleInterview(id, scheduledAt, meetingUrl, actor) {
  if (!actor?.id) throw AppError.unauthorized();
  const existing = await getInterviewVisible(id, actor);
  if (new Date(scheduledAt) <= new Date()) {
    throw AppError.badRequest('Interview must be scheduled in the future');
  }
  if (existing.interviewer_id && await interviewRepository.hasScheduleConflict(
    existing.interviewer_id,
    scheduledAt,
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

module.exports = {
  getRescheduleHistory,
  scheduleInterview,
  rescheduleInterview,
  cancelInterview,
  getInterview,
  getInterviewsByApplication,
};








