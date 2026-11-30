
const database = require('../config/database');

async function create({ actorId, action, entity, details = {} }) {
  const entityType = typeof entity === 'string'
    ? entity
    : entity.type || entity.entityType || 'unknown';

  const entityId = typeof entity === 'object'
    ? entity.id || entity.entityId || null
    : null;

  const result = await database.query(
    `INSERT INTO activity_logs
      (actor_id, action, entity_type, entity_id, metadata)
     VALUES (?, ?, ?, ?, ?)`,
    [actorId, action, entityType, entityId, JSON.stringify(details)]
  );

  const saved = await database.query(
    'SELECT * FROM activity_logs WHERE id = ?',
    [result.insertId]
  );

  return saved.rows[0];
}

async function list(filters = {}) {
  const conditions = [];
  const values = [];

  if (filters.actorId) {
    conditions.push('actor_id = ?');
    values.push(filters.actorId);
  }

  if (filters.action) {
    conditions.push('action = ?');
    values.push(filters.action);
  }

  if (filters.entity) {
    conditions.push('entity_type = ?');
    values.push(filters.entity);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(' AND ')}`
    : '';

  const limit = Math.min(Math.max(Number(filters.limit) || 100, 1), 500);
  values.push(limit);

  const result = await database.query(
    `SELECT * FROM activity_logs
     ${where}
     ORDER BY created_at DESC
     LIMIT ?`,
    values
  );

  return result.rows;
}

module.exports = { create, list };
