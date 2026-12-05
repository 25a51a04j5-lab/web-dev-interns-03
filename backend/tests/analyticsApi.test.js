const request = require('supertest');
const app = require('../src/app');
const authService = require('../src/services/authService');
const userRepository = require('../src/repositories/userRepository');
const analyticsRepository = require('../src/repositories/analyticsRepository');

jest.mock('../src/repositories/analyticsRepository', () => ({
  getDashboard: jest.fn(),
}));

const PASSWORD = 'Passw0rdOK';

async function createUser(role, email, companyId = null) {
  await authService.createStaff({
    name: `${role} User`,
    email,
    password: PASSWORD,
    role,
    companyId,
  });
}

async function getToken(email) {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email, password: PASSWORD });

  return response.body.token;
}

beforeEach(() => {
  userRepository._reset();
  jest.clearAllMocks();

  analyticsRepository.getDashboard.mockResolvedValue({
    summary: {
      totalApplications: 5,
      jobsWithApplications: 2,
      uniqueCandidates: 4,
    },
    applicationsByJob: [],
    applicationsByStage: [],
    applicationsOverTime: [],
    interviewsByStatus: [],
    offersByStatus: [],
    averageTimeToHireDays: null,
  });
});

describe('Analytics API authorization', () => {
  test('unauthenticated requests return 401', async () => {
    const response = await request(app).get('/api/analytics');
    expect(response.status).toBe(401);
  });

  test('candidate cannot access analytics', async () => {
    await createUser('CANDIDATE', 'candidate.analytics@example.com');
    const token = await getToken('candidate.analytics@example.com');

    const response = await request(app)
      .get('/api/analytics')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(403);
  });

  test('Admin can access analytics', async () => {
    await createUser('ADMIN', 'admin.analytics@example.com');
    const token = await getToken('admin.analytics@example.com');

    const response = await request(app)
      .get('/api/analytics')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.dashboard.metrics.totalApplications).toBe(5);
    expect(analyticsRepository.getDashboard).toHaveBeenCalledWith(
      { from: undefined, to: undefined, jobId: undefined, status: undefined },
      undefined
    );
  });

  test('HR can access analytics within their company', async () => {
    await createUser('HR', 'hr.analytics@example.com', 10);
    const token = await getToken('hr.analytics@example.com');

    const response = await request(app)
      .get('/api/analytics')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(analyticsRepository.getDashboard).toHaveBeenCalledWith(
      { from: undefined, to: undefined, jobId: undefined, status: undefined },
      10
    );
  });

  test('invalid date filter returns 400', async () => {
    await createUser('ADMIN', 'admin.date@example.com');
    const token = await getToken('admin.date@example.com');

    const response = await request(app)
      .get('/api/analytics?from=2026-99-99')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(400);
  });

  test('valid filters are passed to analytics repository', async () => {
    await createUser('ADMIN', 'admin.filter@example.com');
    const token = await getToken('admin.filter@example.com');

    const response = await request(app)
      .get('/api/analytics?from=2026-12-01&to=2026-12-05&jobId=3&status=shortlisted')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(analyticsRepository.getDashboard).toHaveBeenCalledWith(
      {
        from: '2026-12-01',
        to: '2026-12-05',
        jobId: 3,
        status: 'SHORTLISTED',
      },
      undefined
    );
  });
});
