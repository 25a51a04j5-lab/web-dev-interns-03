const bcrypt = require('bcryptjs');
const env = require('../src/config/env');
const database = require('../src/config/database');

async function createInitialAdmin(input, databaseAdapter = database) {
  const companyName = typeof input.companyName === 'string' ? input.companyName.trim() : '';
  const adminName = typeof input.adminName === 'string' ? input.adminName.trim() : '';
  const adminEmail = typeof input.adminEmail === 'string' ? input.adminEmail.trim().toLowerCase() : '';
  const adminPassword = input.adminPassword;

  if (
    companyName.length < 2 || companyName.length > 160 ||
    adminName.length < 2 || adminName.length > 100 ||
    adminEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)
  ) {
    throw new Error('Provide a company name, admin name, and valid admin email');
  }
  if (typeof adminPassword !== 'string' || adminPassword.length < 12) {
    throw new Error('The initial admin password must be at least 12 characters');
  }

  const connection = await databaseAdapter.getPool().getConnection();
  let lockAcquired = false;
  let transactionStarted = false;
  try {
    const [lock] = await connection.execute(
      'SELECT GET_LOCK(?, 10) AS acquired',
      ['ats_initial_admin_bootstrap']
    );
    if (Number(lock[0].acquired) !== 1) {
      throw new Error('Could not acquire the initial admin bootstrap lock');
    }
    lockAcquired = true;
    await connection.beginTransaction();
    transactionStarted = true;
    const [existing] = await connection.execute(
      'SELECT (SELECT COUNT(*) FROM users) AS userCount, (SELECT COUNT(*) FROM companies) AS companyCount'
    );
    if (Number(existing[0].userCount) > 0 || Number(existing[0].companyCount) > 0) {
      throw new Error('Initial admin bootstrap is only allowed on an empty users/companies database');
    }

    const [company] = await connection.execute(
      'INSERT INTO companies (name) VALUES (?)',
      [companyName]
    );
    const passwordHash = await bcrypt.hash(adminPassword, env.bcryptRounds);
    await connection.execute(
      `INSERT INTO users (company_id, name, email, password_hash, role)
       VALUES (?, ?, ?, ?, 'ADMIN')`,
      [company.insertId, adminName, adminEmail, passwordHash]
    );
    await connection.commit();
    transactionStarted = false;
    return { companyId: Number(company.insertId), email: adminEmail };
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    throw error;
  } finally {
    try {
      if (lockAcquired) {
        await connection.execute('SELECT RELEASE_LOCK(?)', ['ats_initial_admin_bootstrap']);
      }
    } finally {
      connection.release();
    }
  }
}

async function run() {
  try {
    const created = await createInitialAdmin({
      companyName: process.env.BOOTSTRAP_COMPANY_NAME,
      adminName: process.env.BOOTSTRAP_ADMIN_NAME,
      adminEmail: process.env.BOOTSTRAP_ADMIN_EMAIL,
      adminPassword: process.env.BOOTSTRAP_ADMIN_PASSWORD,
    });
    console.log(`Created the initial company administrator for ${created.email}.`);
  } catch (error) {
    console.error(`Initial admin bootstrap failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await database.close();
  }
}

if (require.main === module) run();

module.exports = { createInitialAdmin };
