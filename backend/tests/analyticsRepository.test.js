
jest.mock('../src/config/database', () => ({
  query: jest.fn(),
}));

const database = require('../src/config/database');
const repository = require('../src/repositories/analyticsRepository');

function mockDashboardQueries() {
  const results = [
    { rows: [{ totalApplications: 5, jobsWithApplications: 2, uniqueCandidates: 4 }] },
    { rows: [{ jobId: 1, jobTitle: 'Developer', applicationCount: 5 }] },
    { rows: [{ stage: 'SHORTLISTED', count: 5 }] },
    { rows: [{ date: '2026-12-01', count: 5 }] },
    { rows: [{ status: 'SCHEDULED', count: 2 }] },
    { rows: [{ status: 'ACCEPTED', count: 1 }] },
    { rows: [{ averageDays: 12 }] },
  ];

  results.forEach(result => database.query.mockResolvedValueOnce(result));
}

beforeEach(() => jest.clearAllMocks());

describe('Analytics repository', () => {
  test('executes all seven dashboard queries', async () => {
    mockDashboardQueries();

    const result = await repository.getDashboard({}, undefined);

    expect(database.query).toHaveBeenCalledTimes(7);
    expect(result.summary.totalApplications).toBe(5);
    expect(result.applicationsByJob).toHaveLength(1);
    expect(result.applicationsByStage).toHaveLength(1);
    expect(result.applicationsOverTime).toHaveLength(1);
    expect(result.interviewsByStatus).toHaveLength(1);
    expect(result.offersByStatus).toHaveLength(1);
    expect(result.averageTimeToHireDays).toBe(12);
  });

  test('applies date, job and application stage filters', async () => {
    mockDashboardQueries();

    await repository.getDashboard({
      from: '2026-12-01',
      to: '2026-12-05',
      jobId: 3,
      status: 'SHORTLISTED',
    }, undefined);

    expect(database.query).toHaveBeenCalledTimes(7);

    for (const [sql, values] of database.query.mock.calls) {
      expect(sql).toContain('a.applied_at >= ?');
      expect(sql).toContain('a.applied_at < DATE_ADD(?, INTERVAL 1 DAY)');
      expect(sql).toContain('a.job_id = ?');
      expect(sql).toContain('a.stage = ?');
      expect(values).toEqual([
        '2026-12-01',
        '2026-12-05',
        3,
        'SHORTLISTED',
      ]);
    }
  });

  test('restricts every dashboard query to the HR company', async () => {
    mockDashboardQueries();

    await repository.getDashboard({}, 10);

    expect(database.query).toHaveBeenCalledTimes(7);

    for (const [sql, values] of database.query.mock.calls) {
      expect(sql).toContain('j.company_id = ?');
      expect(values).toEqual([10]);
    }
  });

  test('combines date and company filters', async () => {
    mockDashboardQueries();

    await repository.getDashboard({
      from: '2026-12-01',
      to: '2026-12-05',
    }, 10);

    for (const [, values] of database.query.mock.calls) {
      expect(values).toEqual([
        '2026-12-01',
        '2026-12-05',
        10,
      ]);
    }
  });

  test('calculates hiring time only for accepted offers', async () => {
    mockDashboardQueries();

    await repository.getDashboard({}, undefined);

    const hiringTimeQuery = database.query.mock.calls[6][0];

    expect(hiringTimeQuery).toContain("o.status = 'ACCEPTED'");
    expect(hiringTimeQuery).toContain('o.accepted_at IS NOT NULL');
    expect(hiringTimeQuery).toContain('o.accepted_at >= a.applied_at');
    expect(hiringTimeQuery).toContain('AVG(TIMESTAMPDIFF(DAY');
  });
});
