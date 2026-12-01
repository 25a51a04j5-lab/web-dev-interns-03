const database = require('../config/database');

let events = [];
let nextId = 1;

async function create({ recipientId, eventType, payload }) {
  if (!database.isDatabaseConfigured()) {
    const event = {
      id: nextId++,
      recipient_id: recipientId,
      event_type: eventType,
      payload: JSON.stringify(payload || {}),
      delivery_status: 'pending',
      attempted_at: null,
      attempt_count: 0,
      last_error: null,
      created_at: new Date(),
    };
    events.push(event);
    return event;
  }

  const result = await database.query(
    `INSERT INTO notification_events
      (recipient_id, event_type, payload, delivery_status, attempt_count)
     VALUES (?, ?, ?, 'pending', 0)`,
    [recipientId, eventType, JSON.stringify(payload || {})]
  );

  const saved = await database.query(
    'SELECT * FROM notification_events WHERE id = ?',
    [result.insertId]
  );

  return saved.rows[0];
}

async function updateAttempt(id, status, error = null) {
  const allowed = ['pending', 'sent', 'failed'];
  if (!allowed.includes(status)) throw new Error('Invalid notification status');

  if (!database.isDatabaseConfigured()) {
    const event = events.find((item) => item.id === Number(id));
    if (!event) return null;
    event.delivery_status = status;
    event.attempt_count += 1;
    event.attempted_at = new Date();
    event.last_error = error;
    return event;
  }

  await database.query(
    `UPDATE notification_events
     SET delivery_status = ?, attempt_count = attempt_count + 1,
         attempted_at = NOW(), last_error = ?
     WHERE id = ?`,
    [status, error, id]
  );

  const result = await database.query(
    'SELECT * FROM notification_events WHERE id = ?',
    [id]
  );

  return result.rows[0] || null;
}

async function list(filters = {}) {
  if (!database.isDatabaseConfigured()) {
    return events.filter((event) =>
      (!filters.recipientId || String(event.recipient_id) === String(filters.recipientId)) &&
      (!filters.eventType || event.event_type === filters.eventType)
    );
  }

  const conditions = [];
  const values = [];

  if (filters.recipientId) {
    conditions.push('recipient_id = ?');
    values.push(filters.recipientId);
  }
  if (filters.eventType) {
    conditions.push('event_type = ?');
    values.push(filters.eventType);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await database.query(
    `SELECT * FROM notification_events ${where} ORDER BY created_at DESC LIMIT 200`,
    values
  );

  return result.rows;
}

function _reset() {
  events = [];
  nextId = 1;
}

module.exports = { create, updateAttempt, list, _reset };
