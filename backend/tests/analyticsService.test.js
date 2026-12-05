jest.mock('../src/repositories/analyticsRepository', () => ({
  getDashboard: jest.fn(),
}));

const analyticsRepository = require('../src/repositories/analyticsRepository');
const service = require('../src/services/analyticsService');

const admin = { id: 1, role: 'ADMIN' };
const hr = { id: 2, role: 'HR', companyId: 10 };

const dashboardData = {
  summary: {
    totalApplications: 10,
    jobsWithApplications: 3,
    uniqueCandidates: 8,
  },
  applicationsByJob: [
    { jobId: 1, jobTitle: 'Frontend Developer', applicationCount: 6 },
    { jobId: 2, jobTitle: 'Backend Developer', applicationCount: 4 },
  ],
  applicationsByStage: [
    { stage: 'SHORTLISTED', count: 4 },
    { stage: 'REJECTED', count: 6 },
  ],
  applicationsOverTime: [
    { date: '2026-12-01', count: 4 },
    { date: '2026-12-02', count: 6 },
  ],
  interviewsByStatus: [
    { status: 'SCHEDULED', count: 3 },
    { status: 'CANCELLED', count: 1 },
  ],
  offersByStatus: [
    { status: 'ACCEPTED', count: 2 },
    { status: 'DECLINED', count: 1 },
    { status: 'ISSUED', count: 1 },
  ],
  averageTimeToHireDays: 12.5,
};

beforeEach(() => {
  jest.clearAllMocks();
  analyticsRepository.getDashboard.mockResolvedValue(dashboardData);
});

describe('Analytics service', () => {
  test('calculates dashboard metrics correctly', async () => {
    const result = await service.getDashboard({}, admin);

    expect(result.metrics).toMatchObject({
      totalApplications: 10,
      jobsWithApplications: 3,
      uniqueCandidates: 8,
      totalInterviews: 4,
      cancelledInterviews: 1,
      interviewCancellationRate: 25,
      totalOffers: 4,
      acceptedOffers: 2,
      declinedOffers: 1,
      pendingOffers: 1,
      offerAcceptanceRate: 66.67,
      averageTimeToHireDays: 12.5,
    });
  });

  test('calculates application stage percentages', async () => {
    const result = await service.getDashboard({}, admin);

    expect(result.applicationsByStage).toEqual([
      { stage: 'SHORTLISTED', count: 4, percentage: 40 },
      { stage: 'REJECTED', count: 6, percentage: 60 },
    ]);
  });

  test('returns application, interview and offer breakdowns', async () => {
    const result = await service.getDashboard({}, admin);

    expect(result.applicationsByJob).toHaveLength(2);
    expect(result.applicationsOverTime).toHaveLength(2);
    expect(result.interviewsByStatus).toHaveLength(2);
    expect(result.offersByStatus).toHaveLength(3);
  });

  test('handles empty analytics data safely', async () => {
    analyticsRepository.getDashboard.mockResolvedValue({
      summary: {
        totalApplications: 0,
        jobsWithApplications: 0,
        uniqueCandidates: 0,
      },
      applicationsByJob: [],
      applicationsByStage: [],
      applicationsOverTime: [],
      interviewsByStatus: [],
      offersByStatus: [],
      averageTimeToHireDays: null,
    });

    const result = await service.getDashboard({}, admin);

    expect(result.metrics.totalApplications).toBe(0);
    expect(result.metrics.offerAcceptanceRate).toBe(0);
    expect(result.metrics.interviewCancellationRate).toBe(0);
    expect(result.metrics.averageTimeToHireDays).toBeNull();
    expect(result.applicationsByStage).toEqual([]);
  });

  test('normalizes valid filters', async () => {
    const result = await service.getDashboard({
      from: '2026-12-01',
      to: '2026-12-05',
      jobId: '3',
      status: 'shortlisted',
    }, admin);

    expect(result.filters).toEqual({
      from: '2026-12-01',
      to: '2026-12-05',
      jobId: 3,
      status: 'SHORTLISTED',
    });

    expect(analyticsRepository.getDashboard).toHaveBeenCalledWith(
      result.filters,
      undefined
    );
  });

  test('rejects invalid calendar dates', () => {
    expect(() => service.parseFilters({
      from: '2026-99-99',
    })).toThrow('from must be a valid date in YYYY-MM-DD format');
  });

  test('rejects a date range where from is later than to', () => {
    expect(() => service.parseFilters({
      from: '2026-12-10',
      to: '2026-12-01',
    })).toThrow('from cannot be later than to');
  });

  test('rejects invalid job IDs', () => {
    expect(() => service.parseFilters({
      jobId: '-2',
    })).toThrow('jobId must be a positive integer');
  });

  test('restricts HR analytics to the assigned company', async () => {
    await service.getDashboard({}, hr);

    expect(analyticsRepository.getDashboard).toHaveBeenCalledWith(
      {},
      10
    );
  });

  test('rejects HR accounts without a company assignment', async () => {
    await expect(service.getDashboard({}, {
      id: 3,
      role: 'HR',
      companyId: null,
    })).rejects.toMatchObject({ status: 403 });

    expect(analyticsRepository.getDashboard).not.toHaveBeenCalled();
  });

  test('does not apply HR company restrictions to Admin', async () => {
    await service.getDashboard({}, admin);

    expect(analyticsRepository.getDashboard).toHaveBeenCalledWith(
      {},
      undefined
    );
  });
});
