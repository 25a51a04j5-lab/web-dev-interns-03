
const interviewRepository = require('../repositories/interviewRepository');
const activityLogService = require('./activityLogService');

async function scheduleInterview(data, actor) {
  if (!data.applicationId || !data.scheduledAt || !actor?.id) {
    throw new Error('Application, schedule time and actor are required');
  }

  const interview = await interviewRepository.create({
    ...data,
    scheduledBy: actor.id,
  });

  await activityLogService.logActivity(
    actor,
    'INTERVIEW_SCHEDULED',
    { type: 'INTERVIEW', id: interview.id },
    { applicationId: data.applicationId }
  );

  return interview;
}

async function rescheduleInterview(id, scheduledAt, meetingUrl, actor) {
  if (!actor?.id) throw new Error('Authenticated actor is required');

  const interview = await interviewRepository.updateSchedule(
    id,
    scheduledAt,
    meetingUrl
  );

  if (!interview) throw new Error('Interview not found or cannot be rescheduled');

  await activityLogService.logActivity(
    actor,
    'INTERVIEW_RESCHEDULED',
    { type: 'INTERVIEW', id },
    { scheduledAt }
  );

  return interview;
}

async function cancelInterview(id, actor) {
  if (!actor?.id) throw new Error('Authenticated actor is required');

  const interview = await interviewRepository.cancel(id);

  if (!interview) throw new Error('Interview not found or already cancelled');

  await activityLogService.logActivity(
    actor,
    'INTERVIEW_CANCELLED',
    { type: 'INTERVIEW', id },
    { applicationId: interview.application_id }
  );

  return interview;
}

async function getInterview(id) {
  return interviewRepository.findById(id);
}

async function getInterviewsByApplication(applicationId) {
  return interviewRepository.findByApplicationId(applicationId);
}

module.exports = {
  scheduleInterview,
  rescheduleInterview,
  cancelInterview,
  getInterview,
  getInterviewsByApplication,
};
