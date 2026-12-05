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

const CONVERSION_STAGES = Object.freeze([
  'APPLIED',
  'SCREENING',
  'INTERVIEW',
  'SELECTED',
  'OFFERED',
]);

const JOB_STATUSES = new Set(['ALL', 'DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED']);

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

function normalizeFilters(filters = {}) {
  const rawJobId = filters.jobId;
  const noJobFilter = rawJobId === undefined || rawJobId === '' || rawJobId === 'all';
  const validJobId = typeof rawJobId === 'number'
    ? Number.isSafeInteger(rawJobId) && rawJobId > 0
    : typeof rawJobId === 'string' && /^[1-9]\d*$/.test(rawJobId);
  if (!noJobFilter && !validJobId) {
    throw AppError.badRequest('jobId must be a positive integer');
  }
  const jobId = noJobFilter ? null : Number(rawJobId);

  const jobStatus = filters.jobStatus === undefined ? 'ALL' : filters.jobStatus;
  if (typeof jobStatus !== 'string' || !JOB_STATUSES.has(jobStatus)) {
    throw AppError.badRequest('jobStatus must be one of ALL, DRAFT, PUBLISHED, CLOSED, or ARCHIVED');
  }

  return { jobId, jobStatus };
}

async function getOverview(user, requestedRange, now = new Date(), requestedFilters = {}) {
  if (!can(user?.role, 'analytics:view')) throw AppError.forbidden();
  if (!Number.isInteger(Number(user.companyId)) || Number(user.companyId) <= 0) {
    throw AppError.forbidden('Staff accounts must belong to a company');
  }

  const range = normalizeRange(requestedRange);
  const filters = normalizeFilters(requestedFilters);
  const window = getDateWindow(range, now);
  const metrics = await analyticsRepository.getMetrics({
    companyId: Number(user.companyId),
    ...filters,
    ...window,
  });
  const applications = Number(metrics.summary.applications);
  const responses = Number(metrics.summary.acceptedOffers) + Number(metrics.summary.declinedOffers);
  const reachedCounts = new Map(
    metrics.stageReach.map((item) => [item.stage, Number(item.count)])
  );
  let previousReached = 0;
  const stageConversion = CONVERSION_STAGES.map((stage, index) => {
    const reached = reachedCounts.get(stage) || 0;
    const conversionRate = index === 0
      ? reached ? 100 : 0
      : previousReached ? Math.round((reached / previousReached) * 100) : null;
    previousReached = reached;
    return { stage, reached, conversionRate };
  });
  const offerTotals = new Map(
    metrics.offerCounts.map((item) => [item.status, Number(item.total)])
  );

  return {
    range,
    startAt: window.startAt,
    filters,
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
    offerOutcomes: {
      draft: offerTotals.get('DRAFT') || 0,
      issued: offerTotals.get('ISSUED') || 0,
      accepted: offerTotals.get('ACCEPTED') || 0,
      declined: offerTotals.get('DECLINED') || 0,
    },
    pipeline: PIPELINE_STAGES.map((stage) => ({
      stage,
      count: Number(metrics.pipeline.find((item) => item.stage === stage)?.count || 0),
    })),
    stageConversion,
    applicationTrend: buildTrend(metrics.applicationTrend, range, window.startAt, now),
    topJobs: metrics.topJobs.map((job) => ({
      jobId: Number(job.jobId),
      title: job.title,
      applications: Number(job.applications),
    })),
    jobOptions: metrics.jobOptions.map((job) => ({
      jobId: Number(job.jobId),
      title: job.title,
      status: job.status,
    })),
  };
}

module.exports = { getDateWindow, getOverview, normalizeFilters, normalizeRange };
