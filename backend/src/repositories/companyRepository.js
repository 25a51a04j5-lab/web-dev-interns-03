const database = require('../config/database');

async function findById(id) {
  const result = await database.query(
    'SELECT id, name, website, description, created_at, updated_at FROM companies WHERE id = ?',
    [id]
  );
  return result.rows[0] || null;
}

async function update(id, { name, website, description }) {
  const result = await database.query(
    `UPDATE companies
     SET name = ?, website = ?, description = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [name, website, description, id]
  );
  if (!result.rows.affectedRows) return null;
  return findById(id);
}

module.exports = { findById, update };
