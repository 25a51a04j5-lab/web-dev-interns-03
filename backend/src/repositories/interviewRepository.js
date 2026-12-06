
const database = require('../config/database');

async function create(interview) {
  const {
    applicationId,
    scheduledBy,
    interviewerId,
    scheduledAt,
    durationMinutes = 60,
    meetingUrl = null,
    notes = null,
  } = interview;

  const result = await database.query(
    `INSERT INTO interviews
      (application_id, scheduled_by, interviewer_id, scheduled_at,
       duration_minutes, meeting_url, notes, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'SCHEDULED')`,
    [
      applicationId,
      scheduledBy,
      interviewerId,
      scheduledAt,
      durationMinutes,
      meetingUrl,
      notes,
    ]
  );

  return findById(result.insertId);
}
async function findById(id) {
  const result = await database.query(
    'SELECT * FROM interviews WHERE id = ?',
    [id]
  );

  return result.rows[0] || null;
}

async function findByApplicationId(applicationId) {
  const result = await database.query(
    `SELECT * FROM interviews
     WHERE application_id = ?
     ORDER BY scheduled_at DESC`,
    [applicationId]
  );

  return result.rows;
}

async function updateSchedule(id, scheduledAt, meetingUrl) {
  const result = await database.query(
    `UPDATE interviews
     SET scheduled_at = ?,
         meeting_url = ?,
         status = 'RESCHEDULED'
     WHERE id = ? AND status IN ('SCHEDULED', 'RESCHEDULED')`,
    [scheduledAt, meetingUrl, id]
  );

  if (result.rows.affectedRows === 0) return null;

  return findById(id);
}

async function cancel(id) {
  const result = await database.query(
    `UPDATE interviews
     SET status = 'CANCELLED'
     WHERE id = ? AND status IN ('SCHEDULED', 'RESCHEDULED')`,
    [id]
  );

  if (result.rows.affectedRows === 0) return null;

  return findById(id);
}

async function createRescheduleHistory(history) {
  await database.query(
    `INSERT INTO interview_reschedule_history
      (interview_id, changed_by, previous_scheduled_at,
       new_scheduled_at, previous_meeting_url, new_meeting_url)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      history.interviewId,
      history.changedBy,
      history.previousScheduledAt,
      history.newScheduledAt,
      history.previousMeetingUrl || null,
      history.newMeetingUrl || null,
    ]
  );
}

async function findRescheduleHistory(interviewId) {
  const result = await database.query(
    `SELECT * FROM interview_reschedule_history
     WHERE interview_id = ?
     ORDER BY changed_at DESC`,
    [interviewId]
  );
  return result.rows;
}

async function createFeedback({ interviewId, submittedBy, rating, comments }) {
  const result = await database.query(
    `INSERT INTO interview_feedback (interview_id, submitted_by, rating, comments)
     VALUES (?, ?, ?, ?)`,
    [interviewId, submittedBy, rating, comments]
  );
  const saved = await database.query(
    `SELECT id, interview_id, submitted_by, rating, comments, created_at
     FROM interview_feedback WHERE id = ?`,
    [result.insertId]
  );
  return saved.rows[0];
}

async function findFeedback(interviewId) {
  const result = await database.query(
    `SELECT f.id, f.interview_id, f.submitted_by, f.rating, f.comments, f.created_at,
            u.name AS author_name
     FROM interview_feedback f
     JOIN users u ON u.id = f.submitted_by
     WHERE f.interview_id = ?
     ORDER BY f.created_at DESC`,
    [interviewId]
  );
  return result.rows;
}

async function isHrInterviewer(interviewerId) {
  const result = await database.query(
    "SELECT id FROM users WHERE id = ? AND role = 'HR'",
    [interviewerId]
  );
  return result.rows.length > 0;
}

async function hasScheduleConflict(interviewerId, scheduledAt, durationMinutes = 60, excludeInterviewId = null) {
  const result = await database.query(
    `SELECT id FROM interviews
     WHERE interviewer_id = ?
       AND status IN ('SCHEDULED', 'RESCHEDULED')
       AND scheduled_at < DATE_ADD(?, INTERVAL ? MINUTE)
       AND DATE_ADD(scheduled_at, INTERVAL duration_minutes MINUTE) > ?
       AND (? IS NULL OR id <> ?)
     LIMIT 1`,
    [interviewerId, scheduledAt, durationMinutes, scheduledAt, excludeInterviewId, excludeInterviewId]
  );
  return result.rows.length > 0;
}

async function cancelWithReason(id, reason) {
  const result = await database.query(
    `UPDATE interviews
     SET status = 'CANCELLED',
         cancellation_reason = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND status IN ('SCHEDULED', 'RESCHEDULED')`,
    [reason || null, id]
  );

  if (result.rows.affectedRows === 0) return null;
  return findById(id);
}

module.exports = {
  cancelWithReason,
  isHrInterviewer,
  hasScheduleConflict,
  findRescheduleHistory,
  createRescheduleHistory,
  create,
  findById,
  findByApplicationId,
  updateSchedule,
  cancel,
  createFeedback,
  findFeedback,
};






