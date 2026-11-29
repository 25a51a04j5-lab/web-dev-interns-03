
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
     VALUES ($1, $2, $3, $4, $5::jsonb)
     RETURNING *`,
    [actorId, action, entityType, entityId, JSON.stringify(details)]
  );

  return result.rows[0];
}

async function list(filters = {}) {
  const conditions = [];
  const values = [];

  if (filters.actorId) {
    values.push(filters.actorId);
    conditions.push(`actor_id = $${values.length}`);
  }

  if (filters.action) {
    values.push(filters.action);
    conditions.push(`action = $${values.length}`);
  }

  if (filters.entity) {
    values.push(filters.entity);
    conditions.push(`entity_type = $${values.length}`);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(' AND ')}`
    : '';

  values.push(Math.min(Math.max(Number(filters.limit) || 100, 1), 500));

  const result = await database.query(
    `SELECT * FROM activity_logs
     ${where}
     ORDER BY created_at DESC
     LIMIT $${values.length}`,
    values
  );

  return result.rows;
}

module.exports = { create, list };
