const AppError = require('../utils/AppError');
const analyticsRepository = require('../repositories/analyticsRepository');
const { can } = require('../config/permissions');

const RANGE_DAYS = Object.freeze({
  '30d': 30,
  '90d': 90,
  '12m': 365,
});

const PIPELINE_STAGES = Object.freeze([
  'APPLIED',
  'SCREENING',
  'INTERVIEW',
  'SELECTED',
  'OFFERED',
  'REJECTED',
  'WITHDRAWN',
]);

function getDateWindow(range, now = new Date()) {
  const days = RANGE_DAYS[range];
  if (!days) throw AppError.badRequest('Range must be one of 30d, 90d, or 12m');

  const end = new Date(now);
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  if (range === '12m') {
    start.setUTCDate(1);
    start.setUTCMonth(start.getUTCMonth() - 11);
  } else {
    start.setUTCDate(start.getUTCDate() - days + 1);
  }

  return {
    startAt: start.toISOString().slice(0, 10),
    endAt: new Date(end.getTime() + 1).toISOString(),
    interval: range === '30d' ? 'day' : range === '90d' ? 'week' : 'month',
  };
}

function formatBucket(date, interval) {
  if (interval === 'month') return date.toISOString().slice(0, 7);
  if (interval === 'week') {
    const monday = new Date(date);
    const day = (monday.getUTCDay() + 6) % 7;
    monday.setUTCDate(monday.getUTCDate() - day);
    return monday.toISOString().slice(0, 10);
  }
  return date.toISOString().slice(0, 10);
}

function buildTrend(rows, range, startAt, now) {
  const interval = range === '30d' ? 'day' : range === '90d' ? 'week' : 'month';
  const counts = new Map(rows.map((row) => [String(row.period), Number(row.applications)]));
  const cursor = new Date(`${startAt}T00:00:00.000Z`);
  const end = new Date(now);
  const buckets = [];

  if (interval === 'week') {
    const day = (cursor.getUTCDay() + 6) % 7;
    cursor.setUTCDate(cursor.getUTCDate() - day);
  } else if (interval === 'month') {
    cursor.setUTCDate(1);
  }

  while (cursor <= end) {
    const period = formatBucket(cursor, interval);
    buckets.push({ period, applications: counts.get(period) || 0 });
    if (interval === 'day') cursor.setUTCDate(cursor.getUTCDate() + 1);
    else if (interval === 'week') cursor.setUTCDate(cursor.getUTCDate() + 7);
    else cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  return buckets;
}

function normalizeRange(value) {
  const range = value === undefined ? '30d' : value;
  if (typeof range !== 'string' || !Object.hasOwn(RANGE_DAYS, range)) {
    throw AppError.badRequest('Range must be one of 30d, 90d, or 12m');
  }
  return range;
}

async function getOverview(user, requestedRange, now = new Date()) {
  if (!can(user?.role, 'analytics:view')) throw AppError.forbidden();
  if (!Number.isInteger(Number(user.companyId)) || Number(user.companyId) <= 0) {
    throw AppError.forbidden('Staff accounts must belong to a company');
  }

  const range = normalizeRange(requestedRange);
  const window = getDateWindow(range, now);
  const metrics = await analyticsRepository.getMetrics({
    companyId: Number(user.companyId),
    ...window,
  });
  const applications = Number(metrics.summary.applications);
  const responses = Number(metrics.summary.acceptedOffers) + Number(metrics.summary.declinedOffers);

  return {
    range,
    startAt: window.startAt,
    summary: {
      activeJobs: Number(metrics.summary.activeJobs),
      applications,
      interviews: Number(metrics.summary.interviews),
      pendingOffers: Number(metrics.summary.pendingOffers),
      offerAcceptanceRate: responses
        ? Math.round((Number(metrics.summary.acceptedOffers) / responses) * 100)
        : 0,
      averageTimeToHireDays: metrics.summary.averageTimeToHireDays === null
        ? null
        : Math.round(Number(metrics.summary.averageTimeToHireDays) * 10) / 10,
    },
    pipeline: PIPELINE_STAGES.map((stage) => ({
      stage,
      count: Number(metrics.pipeline.find((item) => item.stage === stage)?.count || 0),
    })),
    applicationTrend: buildTrend(metrics.applicationTrend, range, window.startAt, now),
    topJobs: metrics.topJobs.map((job) => ({
      jobId: Number(job.jobId),
      title: job.title,
      applications: Number(job.applications),
    })),
  };
}

module.exports = { getDateWindow, getOverview, normalizeRange };
