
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

describe('Authorization tests', () => {
  test('unauthenticated requests return 401', async () => {
    const routes = [
      '/api/admin/ping',
      '/api/hr/ping',
      '/api/candidate/ping',
    ];

    for (const route of routes) {
      const response = await request(app).get(route);
      expect(response.status).toBe(401);
    }
  });

  test('HR cannot access admin-only routes', async () => {
    await createUser('HR', 'hr@example.com');
    const token = await getToken('hr@example.com');

    const response = await request(app)
      .get('/api/admin/ping')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(403);
  });

  test('candidate cannot access HR routes', async () => {
    await createUser('CANDIDATE', 'candidate@example.com');
    const token = await getToken('candidate@example.com');

    const response = await request(app)
      .get('/api/hr/ping')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(403);
  });

  test('candidate can access candidate routes', async () => {
    await createUser('CANDIDATE', 'candidate@example.com');
    const token = await getToken('candidate@example.com');

    const response = await request(app)
      .get('/api/candidate/ping')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
  });
});
