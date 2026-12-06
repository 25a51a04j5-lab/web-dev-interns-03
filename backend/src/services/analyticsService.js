
const AppError = require('../utils/AppError');
const analyticsRepository = require('../repositories/analyticsRepository');

function validateDate(value, field) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw AppError.badRequest(`${field} must be a valid date in YYYY-MM-DD format`);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw AppError.badRequest(`${field} must be a valid date in YYYY-MM-DD format`);
  }
  return value;
}

function parseFilters(query = {}) {
  const from = validateDate(query.from, 'from');
  const to = validateDate(query.to, 'to');

  if (from && to && from > to) {
    throw AppError.badRequest('from cannot be later than to');
  }

  let jobId;
  if (query.jobId !== undefined) {
    jobId = Number(query.jobId);
    if (!Number.isSafeInteger(jobId) || jobId <= 0) {
      throw AppError.badRequest('jobId must be a positive integer');
    }
  }

  let status;
  if (query.status !== undefined) {
    if (
      typeof query.status !== 'string' ||
      !/^[A-Za-z_]{2,40}$/.test(query.status)
    ) {
      throw AppError.badRequest('status must contain 2-40 letters or underscores');
    }
    status = query.status.toUpperCase();
  }

  return { from, to, jobId, status };
}

function number(value) {
  return Number(value || 0);
}

async function getDashboard(query, user) {
  const filters = parseFilters(query);

  let companyId;
  if (user.role === 'HR') {
    if (user.companyId === null || user.companyId === undefined) {
      throw AppError.forbidden('Your HR account is not assigned to a company');
    }
    companyId = user.companyId;
  }

  const data = await analyticsRepository.getDashboard(filters, companyId);

  const totalApplications = number(data.summary?.totalApplications);
  const interviewCounts = Object.fromEntries(
    data.interviewsByStatus.map((item) => [item.status, number(item.count)])
  );
  const offerCounts = Object.fromEntries(
    data.offersByStatus.map((item) => [item.status, number(item.count)])
  );

  const acceptedOffers = offerCounts.ACCEPTED || 0;
  const declinedOffers = offerCounts.DECLINED || 0;
  const respondedOffers = acceptedOffers + declinedOffers;
  const totalInterviews = Object.values(interviewCounts).reduce(
    (total, count) => total + count,
    0
  );
  const cancelledInterviews = interviewCounts.CANCELLED || 0;

  const applicationsByStage = data.applicationsByStage.map((item) => {
    const count = number(item.count);
    return {
      stage: item.stage,
      count,
      percentage: totalApplications
        ? Number(((count / totalApplications) * 100).toFixed(2))
        : 0,
    };
  });

  return {
    filters,
    metrics: {
      totalApplications,
      jobsWithApplications: number(data.summary?.jobsWithApplications),
      uniqueCandidates: number(data.summary?.uniqueCandidates),
      totalInterviews,
      cancelledInterviews,
      interviewCancellationRate: totalInterviews
        ? Number(((cancelledInterviews / totalInterviews) * 100).toFixed(2))
        : 0,
      totalOffers: Object.values(offerCounts).reduce(
        (total, count) => total + count,
        0
      ),
      acceptedOffers,
      declinedOffers,
      pendingOffers: offerCounts.ISSUED || 0,
      offerAcceptanceRate: respondedOffers
        ? Number(((acceptedOffers / respondedOffers) * 100).toFixed(2))
        : 0,
      averageTimeToHireDays:
        data.averageTimeToHireDays === null
          ? null
          : Number(Number(data.averageTimeToHireDays).toFixed(2)),
    },
    applicationsByJob: data.applicationsByJob.map((item) => ({
      jobId: number(item.jobId),
      jobTitle: item.jobTitle,
      count: number(item.applicationCount),
    })),
    applicationsByStage,
    applicationsOverTime: data.applicationsOverTime.map((item) => ({
      date: item.date,
      count: number(item.count),
    })),
    interviewsByStatus: data.interviewsByStatus.map((item) => ({
      status: item.status,
      count: number(item.count),
    })),
    offersByStatus: data.offersByStatus.map((item) => ({
      status: item.status,
      count: number(item.count),
    })),
    definitions: {
      applicationVolume: 'Applications submitted within the selected date window.',
      stageConversion: 'Current application stage counts divided by all applications in the selected cohort.',
      offerAcceptanceRate: 'Accepted offers divided by accepted plus declined offers. Pending offers are excluded.',
      interviewCancellationRate: 'Cancelled interviews divided by all interviews in the selected cohort.',
      averageTimeToHire: 'Average number of calendar days from application submission to accepted offer.',
    },
  };
}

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

module.exports = { getDashboard, parseFilters, getDateWindow, getOverview, normalizeFilters, normalizeRange };

