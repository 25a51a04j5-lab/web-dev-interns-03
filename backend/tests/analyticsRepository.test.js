jest.mock('../src/config/database', () => ({
  query: jest.fn(),
}));

const database = require('../src/config/database');
const repository = require('../src/repositories/analyticsRepository');

beforeEach(() => {
  database.query.mockReset().mockImplementation(async (sql) => {
    if (sql.includes('AS activeJobs')) return { rows: [{ activeJobs: 2 }] };
    if (sql.includes('GROUP BY period')) {
      return { rows: [{ period: '2026-12-01', applications: 3 }] };
    }
    if (sql.includes('AS applications') && sql.includes('COUNT(*)')) {
      return { rows: [{ applications: 8 }] };
    }
    if (sql.includes('GROUP BY a.stage')) {
      return { rows: [{ stage: 'APPLIED', count: 5 }] };
    }
    if (sql.includes('AS interviews')) return { rows: [{ interviews: 1 }] };
    if (sql.includes('GROUP BY o.status')) {
      return { rows: [{ status: 'ACCEPTED', total: 1 }, { status: 'ISSUED', total: 2 }] };
    }
    if (sql.includes('averageTimeToHireDays')) {
      return { rows: [{ averageTimeToHireDays: 12 }] };
    }
    if (sql.includes('AS jobId')) {
      return { rows: [{ jobId: 8, title: 'Engineer', applications: 3 }] };
    }
    throw new Error(`Unexpected analytics query: ${sql}`);
  });
});

test('aggregates analytics with company filters on every data query', async () => {
  const result = await repository.getMetrics({
    companyId: 41,
    startAt: '2026-11-06',
    endAt: '2026-12-06T00:00:00.000Z',
    interval: 'day',
  });

  expect(result).toEqual({
    summary: {
      activeJobs: 2,
      applications: 8,
      interviews: 1,
      pendingOffers: 2,
      acceptedOffers: 1,
      declinedOffers: 0,
      averageTimeToHireDays: 12,
    },
    pipeline: [{ stage: 'APPLIED', count: 5 }],
    applicationTrend: [{ period: '2026-12-01', applications: 3 }],
    topJobs: [{ jobId: 8, title: 'Engineer', applications: 3 }],
  });
  expect(database.query).toHaveBeenCalledTimes(8);
  for (const [, values] of database.query.mock.calls) {
    expect(values).toContain(41);
  }
});

test('rejects unsupported trend intervals', async () => {
  await expect(repository.getMetrics({
    companyId: 41,
    startAt: '2026-11-06',
    endAt: '2026-12-06T00:00:00.000Z',
    interval: 'year',
  })).rejects.toThrow('Unsupported analytics interval "year"');
  expect(database.query).not.toHaveBeenCalled();
});
