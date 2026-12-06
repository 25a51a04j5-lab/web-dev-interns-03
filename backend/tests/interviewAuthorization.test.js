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

describe('Interview authorization', () => {
  test('unauthenticated users cannot access interview endpoints', async () => {
    expect((await request(app).get('/api/interviews/1')).status).toBe(401);
    expect((await request(app).post('/api/applications/1/interviews').send({
      scheduledAt: '2030-01-01T10:00:00',
    })).status).toBe(401);
  });

  test('candidates cannot schedule, reschedule or cancel interviews', async () => {
    await createUser('CANDIDATE', 'candidate-interview@example.com');
    const token = await getToken('candidate-interview@example.com');

    const headers = { Authorization: `Bearer ${token}` };

    expect((await request(app)
      .post('/api/applications/1/interviews')
      .set(headers)
      .send({ scheduledAt: '2030-01-01T10:00:00' })).status).toBe(403);

    expect((await request(app)
      .patch('/api/interviews/1/reschedule')
      .set(headers)
      .send({ scheduledAt: '2030-01-01T11:00:00' })).status).toBe(403);

    expect((await request(app)
      .patch('/api/interviews/1/cancel')
      .set(headers)).status).toBe(403);

    expect((await request(app)
      .post('/api/interviews/1/feedback')
      .set(headers)
      .send({ comments: 'Candidate must not add internal feedback.' })).status).toBe(403);
    expect((await request(app)
      .get('/api/interviews/1/feedback')
      .set(headers)).status).toBe(403);
  });
});
