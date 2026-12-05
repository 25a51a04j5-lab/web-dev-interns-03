jest.mock('../src/repositories/analyticsRepository', () => ({
  getMetrics: jest.fn(),
}));

const request = require('supertest');
const app = require('../src/app');
const authService = require('../src/services/authService');
const analyticsRepository = require('../src/repositories/analyticsRepository');
const analyticsService = require('../src/services/analyticsService');
const userRepository = require('../src/repositories/userRepository');

const metrics = {
  summary: {
    activeJobs: 4,
    applications: 11,
    interviews: 3,
    pendingOffers: 2,
    acceptedOffers: 3,
    declinedOffers: 1,
    averageTimeToHireDays: '18.26',
  },
  pipeline: [
    { stage: 'APPLIED', count: 6 },
    { stage: 'SCREENING', count: 3 },
    { stage: 'INTERVIEW', count: 2 },
  ],
  applicationTrend: [{ period: '2026-12-05', applications: 4 }],
  topJobs: [{ jobId: 7, title: 'Product Engineer', applications: 5 }],
};

async function staffToken(role, email) {
  await authService.createStaff({
    name: `${role} User`,
    email,
    password: 'Passw0rdOK',
    role,
    companyId: 41,
  });
  const result = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'Passw0rdOK' });
  return result.body.token;
}

beforeEach(() => {
  userRepository._reset();
  analyticsRepository.getMetrics.mockReset().mockResolvedValue(metrics);
});

test('12-month range starts at the first day of the current month eleven months earlier', () => {
  expect(analyticsService.getDateWindow('12m', new Date('2026-12-05T12:00:00.000Z'))).toEqual({
    startAt: '2026-01-01',
    endAt: '2026-12-05T12:00:00.001Z',
    interval: 'month',
  });
});

describe('analytics overview', () => {
  test.each(['ADMIN', 'HR'])('%s can read company-scoped analytics', async (role) => {
    const token = await staffToken(role, `${role.toLowerCase()}-analytics@example.test`);

    const response = await request(app)
      .get('/api/analytics/overview?range=30d')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.analytics).toMatchObject({
      range: '30d',
      summary: {
        activeJobs: 4,
        applications: 11,
        interviews: 3,
        pendingOffers: 2,
        offerAcceptanceRate: 75,
        averageTimeToHireDays: 18.3,
      },
      pipeline: [
        { stage: 'APPLIED', count: 6 },
        { stage: 'SCREENING', count: 3 },
        { stage: 'INTERVIEW', count: 2 },
        { stage: 'SELECTED', count: 0 },
        { stage: 'OFFERED', count: 0 },
        { stage: 'REJECTED', count: 0 },
        { stage: 'WITHDRAWN', count: 0 },
      ],
      topJobs: [{ jobId: 7, title: 'Product Engineer', applications: 5 }],
    });
    expect(response.body.analytics.applicationTrend).toHaveLength(30);
    expect(analyticsRepository.getMetrics).toHaveBeenCalledWith(
      expect.objectContaining({ companyId: 41, interval: 'day' })
    );
  });

  test('requires authentication and denies candidate access', async () => {
    const anonymous = await request(app).get('/api/analytics/overview');
    expect(anonymous.status).toBe(401);

    const candidate = await authService.registerCandidate({
      name: 'Candidate',
      email: 'candidate-analytics@example.test',
      password: 'Passw0rdOK',
    });
    const denied = await request(app)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${candidate.token}`);

    expect(denied.status).toBe(403);
    expect(analyticsRepository.getMetrics).not.toHaveBeenCalled();
  });

  test('rejects unsupported ranges', async () => {
    const token = await staffToken('HR', 'hr-range@example.test');
    const response = await request(app)
      .get('/api/analytics/overview?range=everything')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(analyticsRepository.getMetrics).not.toHaveBeenCalled();
  });
});
