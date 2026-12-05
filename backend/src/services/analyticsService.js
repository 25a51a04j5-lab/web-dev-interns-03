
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

module.exports = { getDashboard, parseFilters };
