const mysql = require('mysql2/promise');
const env = require('./env');

let pool;

function isDatabaseConfigured() {
  if (env.nodeEnv === 'test') return false;
  return Boolean(env.databaseUrl || (env.databaseName && env.databaseUser));
}

function getPool() {
  if (!isDatabaseConfigured()) {
    throw new Error('MySQL database configuration is required for database-backed repositories');
  }

  if (!pool) {
    const options = env.databaseUrl || {
      host: env.databaseHost,
      port: env.databasePort,
      database: env.databaseName,
      user: env.databaseUser,
      password: env.databasePassword,
      ssl: env.databaseEnableSsl ? { minVersion: 'TLSv1.2' } : undefined,
      waitForConnections: true,
      connectionLimit: 10,
    };

    if (env.databaseSslCa) {
      if (typeof options === 'string') {
        throw new Error('Use DATABASE_HOST settings with DATABASE_SSL_CA for verified MySQL TLS');
      }
      options.ssl = {
        ca: env.databaseSslCa.replace(/\\n/g, '\n'),
        rejectUnauthorized: true,
      };
    }

    pool = mysql.createPool(options);
  }

  return pool;
}

async function query(sql, values = []) {
  const [rows] = await getPool().execute(sql, values);
  return { rows, insertId: rows.insertId };
}

async function close() {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}

module.exports = { close, getPool, isDatabaseConfigured, query };
