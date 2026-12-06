const bcrypt = require('bcryptjs');
const { createInitialAdmin } = require('../scripts/createInitialAdmin');

function createDatabase(existing = { userCount: 0, companyCount: 0 }) {
  const calls = [];
  const connection = {
    beginTransaction: jest.fn(),
    commit: jest.fn(),
    rollback: jest.fn(),
    release: jest.fn(),
    execute: jest.fn(async (sql, values = []) => {
      calls.push({ sql, values });
      if (sql.includes('GET_LOCK')) return [[{ acquired: 1 }]];
      if (sql.startsWith('SELECT')) return [[existing]];
      if (sql.includes('INSERT INTO companies')) return [{ insertId: 23 }];
      return [{ insertId: 42 }];
    }),
  };
  return {
    calls,
    connection,
    adapter: { getPool: () => ({ getConnection: async () => connection }) },
  };
}

const credentials = {
  companyName: 'Northstar Test',
  adminName: 'First Admin',
  adminEmail: 'ADMIN@EXAMPLE.TEST',
  adminPassword: 'a-strong-initial-password',
};

test('creates a company and password-hashed admin atomically on an empty database', async () => {
  const { adapter, connection, calls } = createDatabase();

  const result = await createInitialAdmin(credentials, adapter);
  const adminInsert = calls.find(({ sql }) => sql.includes('INSERT INTO users'));

  expect(result).toEqual({ companyId: 23, email: 'admin@example.test' });
  expect(connection.commit).toHaveBeenCalledTimes(1);
  expect(connection.rollback).not.toHaveBeenCalled();
  expect(connection.release).toHaveBeenCalledTimes(1);
  expect(adminInsert.values.slice(0, 3)).toEqual([23, 'First Admin', 'admin@example.test']);
  expect(await bcrypt.compare(credentials.adminPassword, adminInsert.values[3])).toBe(true);
});

test('refuses to bootstrap an existing company or users and rolls back', async () => {
  const { adapter, connection, calls } = createDatabase({ userCount: 1, companyCount: 1 });

  await expect(createInitialAdmin(credentials, adapter)).rejects.toThrow('only allowed on an empty');

  expect(connection.rollback).toHaveBeenCalledTimes(1);
  expect(connection.commit).not.toHaveBeenCalled();
  expect(calls.some(({ sql }) => sql.includes('INSERT INTO'))).toBe(false);
  expect(connection.release).toHaveBeenCalledTimes(1);
});

test('rejects a weak initial password before opening a database connection', async () => {
  const adapter = { getPool: jest.fn() };

  await expect(createInitialAdmin({ ...credentials, adminPassword: 'short' }, adapter))
    .rejects.toThrow('at least 12 characters');
  expect(adapter.getPool).not.toHaveBeenCalled();
});
