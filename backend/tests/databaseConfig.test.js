jest.mock('mysql2/promise', () => ({
  createPool: jest.fn(() => ({ end: jest.fn().mockResolvedValue(undefined) })),
}));

const mysql = require('mysql2/promise');
const env = require('../src/config/env');
const database = require('../src/config/database');

const originalEnv = {
  nodeEnv: env.nodeEnv,
  databaseUrl: env.databaseUrl,
  databaseHost: env.databaseHost,
  databasePort: env.databasePort,
  databaseName: env.databaseName,
  databaseUser: env.databaseUser,
  databasePassword: env.databasePassword,
  databaseSslCa: env.databaseSslCa,
};

beforeEach(() => {
  env.nodeEnv = 'development';
});

afterEach(async () => {
  await database.close();
  mysql.createPool.mockClear();
  Object.assign(env, originalEnv);
});

test('configures verified TLS for a host-based managed MySQL connection', () => {
  Object.assign(env, {
    databaseUrl: '',
    databaseHost: 'mysql.example.test',
    databasePort: 3306,
    databaseName: 'ats',
    databaseUser: 'ats_app',
    databasePassword: 'local-test-password',
    databaseSslCa: '-----BEGIN CERTIFICATE-----\\nlocal-test-ca\\n-----END CERTIFICATE-----',
  });

  database.getPool();

  expect(mysql.createPool).toHaveBeenCalledWith(expect.objectContaining({
    host: 'mysql.example.test',
    ssl: {
      ca: '-----BEGIN CERTIFICATE-----\nlocal-test-ca\n-----END CERTIFICATE-----',
      rejectUnauthorized: true,
    },
  }));
});

test('does not silently ignore a TLS CA supplied with a database URL', () => {
  Object.assign(env, {
    databaseUrl: 'mysql://ats_app:password@mysql.example.test:3306/ats',
    databaseSslCa: '-----BEGIN CERTIFICATE-----',
  });

  expect(() => database.getPool()).toThrow(
    'Use DATABASE_HOST settings with DATABASE_SSL_CA for verified MySQL TLS'
  );
  expect(mysql.createPool).not.toHaveBeenCalled();
});
