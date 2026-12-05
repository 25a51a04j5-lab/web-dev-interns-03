const database = require('../config/database');

const users = new Map();
let nextId = 1;

function toUser(row) {
  return row && {
    id: Number(row.id),
    companyId: row.company_id === null ? null : Number(row.company_id),
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    isActive: row.is_active,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

async function create({ name, email, passwordHash, role, companyId = null }) {
  if (database.isDatabaseConfigured()) {
    const { insertId } = await database.query(
      `INSERT INTO users (company_id, name, email, password_hash, role)
       VALUES (?, ?, ?, ?, ?)`,
      [companyId, name, email, passwordHash, role],
    );
    const { rows: created } = await database.query(
      `SELECT id, company_id, name, email, password_hash, role, is_active, created_at
       FROM users WHERE id = ?`,
      [insertId],
    );
    return toUser(created[0]);
  }

  const user = {
    id: nextId++,
    companyId,
    name,
    email,
    passwordHash,
    role,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  users.set(user.id, user);
  return { ...user };
}

async function findByEmail(email) {
  if (database.isDatabaseConfigured()) {
    const { rows } = await database.query(
      `SELECT id, company_id, name, email, password_hash, role, is_active, created_at
       FROM users
       WHERE email = ?`,
      [email],
    );
    return toUser(rows[0]);
  }

  for (const u of users.values()) if (u.email === email) return { ...u };
  return null;
}

async function findById(id) {
  if (database.isDatabaseConfigured()) {
    const { rows } = await database.query(
      `SELECT id, company_id, name, email, password_hash, role, is_active, created_at
       FROM users
       WHERE id = ?`,
      [id],
    );
    return toUser(rows[0]);
  }

  return users.get(Number(id)) ? { ...users.get(Number(id)) } : null;
}

async function list() {
  if (database.isDatabaseConfigured()) {
    const { rows } = await database.query(
      `SELECT id, company_id, name, email, password_hash, role, is_active, created_at
       FROM users
       ORDER BY id`,
    );
    return rows.map(toUser);
  }

  return [...users.values()].map((user) => ({ ...user }));
}

async function listStaffByCompany(companyId) {
  if (database.isDatabaseConfigured()) {
    const { rows } = await database.query(
      `SELECT id, company_id, name, email, password_hash, role, is_active, created_at
       FROM users
       WHERE company_id = ? AND role IN ('ADMIN', 'HR')
       ORDER BY id`,
      [companyId],
    );
    return rows.map(toUser);
  }
  return [...users.values()]
    .filter((user) => Number(user.companyId) === Number(companyId) && ['ADMIN', 'HR'].includes(user.role))
    .map((user) => ({ ...user }));
}

async function setActive(id, isActive) {
  if (database.isDatabaseConfigured()) {
    await database.query(
      `UPDATE users
       SET is_active = ?, updated_at = NOW()
       WHERE id = ?`,
      [isActive, id],
    );
    return;
  }

  const u = users.get(Number(id));
  if (u) u.isActive = isActive;
}

// Test helper only
function _reset() {
  if (database.isDatabaseConfigured()) return;
  users.clear();
  nextId = 1;
}

module.exports = { create, findByEmail, findById, list, listStaffByCompany, setActive, _reset };
