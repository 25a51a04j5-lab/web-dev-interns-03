
const database = require('../config/database');

async function create(interview) {
  const {
    applicationId,
    scheduledBy,
    scheduledAt,
    durationMinutes = 60,
    meetingUrl = null,
    notes = null,
  } = interview;

  const result = await database.query(
    `INSERT INTO interviews
      (application_id, scheduled_by, scheduled_at,
       duration_minutes, meeting_url, notes, status)
     VALUES (?, ?, ?, ?, ?, ?, 'SCHEDULED')`,
    [
      applicationId,
      scheduledBy,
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

module.exports = {
  create,
  findById,
  findByApplicationId,
  updateSchedule,
  cancel,
};
