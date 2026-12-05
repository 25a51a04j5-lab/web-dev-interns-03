
const database = require('../config/database');

function buildApplicationFilter(filters, companyId) {
  const conditions = [];
  const values = [];

  if (filters.from) {
    conditions.push('a.applied_at >= ?');
    values.push(filters.from);
  }
  if (filters.to) {
    conditions.push('a.applied_at < DATE_ADD(?, INTERVAL 1 DAY)');
    values.push(filters.to);
  }
  if (filters.jobId) {
    conditions.push('a.job_id = ?');
    values.push(filters.jobId);
  }
  if (filters.status) {
    conditions.push('a.stage = ?');
    values.push(filters.status);
  }
  if (companyId !== undefined && companyId !== null) {
    conditions.push('j.company_id = ?');
    values.push(companyId);
  }

  return {
    sql: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    values,
  };
}

async function getDashboard(filters, companyId) {
  const filter = buildApplicationFilter(filters, companyId);
  const applicationJoin = `
    FROM applications a
    JOIN jobs j ON j.id = a.job_id
    ${filter.sql}
  `;

  const [summary, byJob, byStage, overTime, interviews, offers, hiringTime] =
    await Promise.all([
      database.query(
        `SELECT COUNT(DISTINCT a.id) AS totalApplications,
                COUNT(DISTINCT a.job_id) AS jobsWithApplications,
                COUNT(DISTINCT a.candidate_id) AS uniqueCandidates
         ${applicationJoin}`,
        filter.values
      ),
      database.query(
        `SELECT j.id AS jobId, j.title AS jobTitle,
                COUNT(a.id) AS applicationCount
         ${applicationJoin}
         GROUP BY j.id, j.title
         ORDER BY applicationCount DESC`,
        filter.values
      ),
      database.query(
        `SELECT a.stage, COUNT(a.id) AS count
         ${applicationJoin}
         GROUP BY a.stage
         ORDER BY count DESC`,
        filter.values
      ),
      database.query(
        `SELECT DATE(a.applied_at) AS date, COUNT(a.id) AS count
         ${applicationJoin}
         GROUP BY DATE(a.applied_at)
         ORDER BY date`,
        filter.values
      ),
      database.query(
        `SELECT i.status, COUNT(i.id) AS count
         FROM interviews i
         JOIN applications a ON a.id = i.application_id
         JOIN jobs j ON j.id = a.job_id
         ${filter.sql}
         GROUP BY i.status`,
        filter.values
      ),
      database.query(
        `SELECT o.status, COUNT(o.id) AS count
         FROM offers o
         JOIN applications a ON a.id = o.application_id
         JOIN jobs j ON j.id = a.job_id
         ${filter.sql}
         GROUP BY o.status`,
        filter.values
      ),
      database.query(
        `SELECT AVG(TIMESTAMPDIFF(DAY, a.applied_at, o.accepted_at)) AS averageDays
         FROM offers o
         JOIN applications a ON a.id = o.application_id
         JOIN jobs j ON j.id = a.job_id
         ${filter.sql ? `${filter.sql} AND` : 'WHERE'}
         o.status = 'ACCEPTED'
         AND o.accepted_at IS NOT NULL
         AND o.accepted_at >= a.applied_at`,
        filter.values
      ),
    ]);

  return {
    summary: summary.rows[0],
    applicationsByJob: byJob.rows,
    applicationsByStage: byStage.rows,
    applicationsOverTime: overTime.rows,
    interviewsByStatus: interviews.rows,
    offersByStatus: offers.rows,
    averageTimeToHireDays: hiringTime.rows[0]?.averageDays ?? null,
  };
}

module.exports = { getDashboard };

