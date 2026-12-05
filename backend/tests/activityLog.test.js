const request = require('supertest');
const app = require('../src/app');
const authService = require('../src/services/authService');
const userRepository = require('../src/repositories/userRepository');

const PASSWORD = 'Passw0rdOK';

async function createUser(role, email) {
  await authService.createStaff({
    name: `${role} User`,
    email,
    password: PASSWORD,
    role,
  });
}

async function getToken(email) {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email, password: PASSWORD });
  return response.body.token;
}

beforeEach(() => userRepository._reset());

describe('Activity Log authorization', () => {
  test('unauthenticated users receive 401', async () => {
    const response = await request(app).get('/api/activity-logs');
    expect(response.status).toBe(401);
  });

  test('candidate receives 403', async () => {
    await createUser('CANDIDATE', 'activitycandidate@example.com');
    const token = await getToken('activitycandidate@example.com');
    const response = await request(app)
      .get('/api/activity-logs')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(403);
  });

  test('HR cannot access system activity logs', async () => {
    await createUser('HR', 'activityhr@example.com');
    const token = await getToken('activityhr@example.com');
    const response = await request(app)
      .get('/api/activity-logs')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(403);
  });

  test('Admin can access activity logs', async () => {
    await createUser('ADMIN', 'activityadmin@example.com');
    const token = await getToken('activityadmin@example.com');
    const response = await request(app)
      .get('/api/activity-logs')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
  });
});
