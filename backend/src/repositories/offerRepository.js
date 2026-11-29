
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

  const result = await database.query(
    `INSERT INTO offers
      (application_id, created_by, salary, currency,
       joining_date, expires_at, details, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'DRAFT')`,
    [
      applicationId,
      createdBy,
      salary,
      currency,
      joiningDate,
      expiresAt,
      details,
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

async function updateStatus(id, status) {
  const allowedStatuses = ['ISSUED', 'ACCEPTED', 'DECLINED'];

  if (!allowedStatuses.includes(status)) {
    throw new Error('Invalid offer status');
  }

  const allowedPreviousStatuses = {
    ISSUED: ['DRAFT'],
    ACCEPTED: ['ISSUED'],
    DECLINED: ['ISSUED'],
  };

  const placeholders = allowedPreviousStatuses[status].map(() => '?').join(', ');

  const result = await database.query(
    `UPDATE offers
     SET status = ?
     WHERE id = ? AND status IN (${placeholders})`,
    [status, id, ...allowedPreviousStatuses[status]]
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
