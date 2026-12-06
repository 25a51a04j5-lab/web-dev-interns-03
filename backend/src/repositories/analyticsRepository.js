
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


async function getMetrics({ companyId, startAt, endAt, interval }) {
  const trendExpression = {
    day: "DATE_FORMAT(a.applied_at, '%Y-%m-%d')",
    week: "DATE_FORMAT(DATE_SUB(DATE(a.applied_at), INTERVAL WEEKDAY(a.applied_at) DAY), '%Y-%m-%d')",
    month: "DATE_FORMAT(a.applied_at, '%Y-%m')"
  }[interval];

  if (!trendExpression) throw new Error("Unsupported analytics interval");

  const [
    jobCounts, applicationCounts, pipeline, interviewCounts,
    offerCounts, timeToHire, trend, topJobs
  ] = await Promise.all([
    database.query(
      "SELECT COUNT(*) AS activeJobs FROM jobs WHERE company_id = ? AND status = 'PUBLISHED'",
      [companyId]
    ),
    database.query(
      "SELECT COUNT(*) AS applications FROM applications a JOIN jobs j ON j.id = a.job_id WHERE j.company_id = ? AND a.applied_at >= ? AND a.applied_at < ?",
      [companyId, startAt, endAt]
    ),
    database.query(
      "SELECT a.stage, COUNT(*) AS count FROM applications a JOIN jobs j ON j.id = a.job_id WHERE j.company_id = ? AND a.applied_at >= ? AND a.applied_at < ? GROUP BY a.stage",
      [companyId, startAt, endAt]
    ),
    database.query(
      "SELECT COUNT(*) AS interviews FROM interviews i JOIN applications a ON a.id = i.application_id JOIN jobs j ON j.id = a.job_id WHERE j.company_id = ? AND i.status <> 'CANCELLED' AND i.scheduled_at >= ? AND i.scheduled_at < ?",
      [companyId, startAt, endAt]
    ),
    database.query(
      "SELECT o.status, COUNT(*) AS total FROM offers o JOIN applications a ON a.id = o.application_id JOIN jobs j ON j.id = a.job_id WHERE j.company_id = ? AND o.created_at >= ? AND o.created_at < ? GROUP BY o.status",
      [companyId, startAt, endAt]
    ),
    database.query(
      "SELECT AVG(TIMESTAMPDIFF(DAY, a.applied_at, o.accepted_at)) AS averageTimeToHireDays FROM offers o JOIN applications a ON a.id = o.application_id JOIN jobs j ON j.id = a.job_id WHERE j.company_id = ? AND o.status = 'ACCEPTED' AND o.accepted_at >= ? AND o.accepted_at < ?",
      [companyId, startAt, endAt]
    ),
    database.query(
      "SELECT " + trendExpression + " AS period, COUNT(*) AS applications FROM applications a JOIN jobs j ON j.id = a.job_id WHERE j.company_id = ? AND a.applied_at >= ? AND a.applied_at < ? GROUP BY period ORDER BY period",
      [companyId, startAt, endAt]
    ),
    database.query(
      "SELECT j.id AS jobId, j.title, COUNT(a.id) AS applications FROM jobs j LEFT JOIN applications a ON a.job_id = j.id AND a.applied_at >= ? AND a.applied_at < ? WHERE j.company_id = ? GROUP BY j.id, j.title ORDER BY applications DESC, j.created_at DESC LIMIT 5",
      [startAt, endAt, companyId]
    )
  ]);

  const offerTotals = new Map(offerCounts.rows.map(row => [row.status, Number(row.total)]));

  return {
    summary: {
      activeJobs: Number(jobCounts.rows[0]?.activeJobs || 0),
      applications: Number(applicationCounts.rows[0]?.applications || 0),
      interviews: Number(interviewCounts.rows[0]?.interviews || 0),
      pendingOffers: offerTotals.get("ISSUED") || 0,
      acceptedOffers: offerTotals.get("ACCEPTED") || 0,
      declinedOffers: offerTotals.get("DECLINED") || 0,
      averageTimeToHireDays: timeToHire.rows[0]?.averageTimeToHireDays ?? null
    },
    pipeline: pipeline.rows,
    applicationTrend: trend.rows,
    topJobs: topJobs.rows
  };
}
module.exports = { getDashboard, getMetrics };


