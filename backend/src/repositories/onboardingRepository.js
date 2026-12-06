const database = require('../config/database');

const tasks = new Map();
let nextId = 1;

function mapTask(row) {
  return {
    id: Number(row.id),
    applicationId: Number(row.application_id ?? row.applicationId),
    title: row.title,
    description: row.description,
    dueAt: row.due_at ?? row.dueAt ?? null,
    completedAt: row.completed_at ?? row.completedAt ?? null,
    completedBy: row.completed_by ?? row.completedBy ?? null,
    createdBy: Number(row.created_by ?? row.createdBy),
    createdAt: row.created_at ?? row.createdAt,
    updatedAt: row.updated_at ?? row.updatedAt,
  };
}

async function findById(id) {
  if (database.isDatabaseConfigured()) {
    const result = await database.query('SELECT * FROM onboarding_tasks WHERE id = ?', [id]);
    return result.rows[0] ? mapTask(result.rows[0]) : null;
  }
  const task = tasks.get(Number(id));
  return task ? { ...task } : null;
}

async function listByApplication(applicationId) {
  if (database.isDatabaseConfigured()) {
    const result = await database.query(
      `SELECT * FROM onboarding_tasks
       WHERE application_id = ?
       ORDER BY due_at IS NULL, due_at, id`,
      [applicationId]
    );
    return result.rows.map(mapTask);
  }
  return [...tasks.values()]
    .filter((task) => task.applicationId === Number(applicationId))
    .sort((a, b) => String(a.dueAt || '').localeCompare(String(b.dueAt || '')) || a.id - b.id)
    .map((task) => ({ ...task }));
}

async function create({ applicationId, title, description, dueAt, createdBy }) {
  if (database.isDatabaseConfigured()) {
    const result = await database.query(
      `INSERT INTO onboarding_tasks
        (application_id, title, description, due_at, created_by)
       VALUES (?, ?, ?, ?, ?)`,
      [applicationId, title, description || null, dueAt || null, createdBy]
    );
    return findById(result.insertId);
  }
  const now = new Date().toISOString();
  const task = {
    id: nextId++,
    applicationId: Number(applicationId),
    title,
    description: description || null,
    dueAt: dueAt || null,
    completedAt: null,
    completedBy: null,
    createdBy: Number(createdBy),
    createdAt: now,
    updatedAt: now,
  };
  tasks.set(task.id, task);
  return { ...task };
}

async function update(id, { title, description, dueAt }) {
  if (database.isDatabaseConfigured()) {
    const result = await database.query(
      `UPDATE onboarding_tasks
       SET title = ?, description = ?, due_at = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [title, description || null, dueAt || null, id]
    );
    if (!result.rows.affectedRows) return null;
    return findById(id);
  }
  const task = tasks.get(Number(id));
  if (!task) return null;
  Object.assign(task, { title, description: description || null, dueAt: dueAt || null, updatedAt: new Date().toISOString() });
  return { ...task };
}

async function complete(id, candidateId) {
  if (database.isDatabaseConfigured()) {
    const result = await database.query(
      `UPDATE onboarding_tasks
       SET completed_at = CURRENT_TIMESTAMP, completed_by = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND completed_at IS NULL`,
      [candidateId, id]
    );
    if (!result.rows.affectedRows) return null;
    return findById(id);
  }
  const task = tasks.get(Number(id));
  if (!task || task.completedAt) return null;
  task.completedAt = new Date().toISOString();
  task.completedBy = Number(candidateId);
  task.updatedAt = task.completedAt;
  return { ...task };
}

function _reset() {
  if (database.isDatabaseConfigured()) return;
  tasks.clear();
  nextId = 1;
}

module.exports = { findById, listByApplication, create, update, complete, _reset };
