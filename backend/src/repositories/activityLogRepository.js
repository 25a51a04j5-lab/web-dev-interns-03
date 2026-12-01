const database = require('../config/database');

let logs = [];
let nextId = 1;

async function create({ actorId, action, entity, details = {} }) {
  const entityType = typeof entity === 'string'
    ? entity
    : entity.type || entity.entityType || 'unknown';

  const entityId = typeof entity === 'object'
    ? entity.id || entity.entityId || null
    : null;

  if (!database.isDatabaseConfigured()) {
    const saved = {
      id: nextId++,
      actor_id: actorId,
      action,
      entity_type: entityType,
      entity_id: entityId,
      metadata: JSON.stringify(details),
      created_at: new Date(),
    };
    logs.push(saved);
    return saved;
  }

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
  if (!database.isDatabaseConfigured()) {
    let result = [...logs];

    if (filters.actorId) {
      result = result.filter((log) => String(log.actor_id) === String(filters.actorId));
    }
    if (filters.action) {
      result = result.filter((log) => log.action === filters.action);
    }
    if (filters.entity) {
      result = result.filter((log) => log.entity_type === filters.entity);
    }

    const limit = Math.min(Math.max(Number(filters.limit) || 100, 1), 500);
    return result.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, limit);
  }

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

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.min(Math.max(Number(filters.limit) || 100, 1), 500);
  values.push(limit);

  const result = await database.query(
    `SELECT * FROM activity_logs ${where} ORDER BY created_at DESC LIMIT ?`,
    values
  );

  return result.rows;
}

function _reset() {
  logs = [];
  nextId = 1;
}

module.exports = { create, list, _reset };
