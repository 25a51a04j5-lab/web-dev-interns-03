const database = require('../config/database');

async function create(offer) {
  const {
    applicationId,
    createdBy,
    salary,
    currency = 'INR',
    joiningDate,
    expiresAt,
    details = null,
  } = offer;

  const snapshot = details
    ? JSON.stringify(details)
    : JSON.stringify({});

  const result = await database.query(
    `INSERT INTO offers
      (application_id, issued_by, salary, salary_currency,
       start_date, expiry_date, template_snapshot, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'DRAFT')`,
    [
      applicationId,
      createdBy,
      salary,
      currency,
      joiningDate,
      expiresAt,
      snapshot,
    ]
  );

  return findById(result.insertId);
}

async function findById(id) {
  const result = await database.query(
    'SELECT * FROM offers WHERE id = ?',
    [id]
  );

  return result.rows[0] || null;
}

async function findByApplicationId(applicationId) {
  const result = await database.query(
    `SELECT * FROM offers
     WHERE application_id = ?
     ORDER BY created_at DESC`,
    [applicationId]
  );

  return result.rows;
}

async function updateStatus(id, status, responseNote = null) {
  const transitions = {
    ISSUED: ['DRAFT'],
    ACCEPTED: ['ISSUED'],
    DECLINED: ['ISSUED'],
  };

  if (!transitions[status]) {
    throw new Error('Invalid offer status');
  }

  const previous = transitions[status];
  const placeholders = previous.map(() => '?').join(', ');

  const result = await database.query(
    `UPDATE offers
     SET status = ?,
         issued_at = CASE WHEN ? = 'ISSUED' THEN CURRENT_TIMESTAMP ELSE issued_at END,
         accepted_at = CASE WHEN ? = 'ACCEPTED' THEN CURRENT_TIMESTAMP ELSE accepted_at END,
         declined_at = CASE WHEN ? = 'DECLINED' THEN CURRENT_TIMESTAMP ELSE declined_at END,
         responded_at = CASE WHEN ? IN ('ACCEPTED', 'DECLINED') THEN CURRENT_TIMESTAMP ELSE responded_at END,
         response_note = CASE WHEN ? IN ('ACCEPTED', 'DECLINED') THEN ? ELSE response_note END
     WHERE id = ? AND status IN (${placeholders})`,
    [
      status, status, status, status, status, status,
      responseNote, id, ...previous,
    ]
  );

  if (result.rows.affectedRows === 0) return null;

  return findById(id);
}

module.exports = {
  create,
  findById,
  findByApplicationId,
  updateStatus,
};
