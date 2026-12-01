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

describe('Offer authorization', () => {
  test('unauthenticated users cannot access offer endpoints', async () => {
    expect((await request(app).get('/api/offers/1')).status).toBe(401);
    expect((await request(app)
      .post('/api/applications/1/offers')
      .send({ salary: 50000 })).status).toBe(401);
  });

  test('candidates cannot create or issue offers', async () => {
    await createUser('CANDIDATE', 'candidate-offer@example.com');
    const token = await getToken('candidate-offer@example.com');
    const headers = { Authorization: `Bearer ${token}` };

    expect((await request(app)
      .post('/api/applications/1/offers')
      .set(headers)
      .send({ salary: 50000 })).status).toBe(403);

    expect((await request(app)
      .patch('/api/offers/1/issue')
      .set(headers)).status).toBe(403);
  });

  test('HR cannot respond to candidate offers', async () => {
    await createUser('HR', 'hr-offer@example.com');
    const token = await getToken('hr-offer@example.com');

    expect((await request(app)
      .patch('/api/offers/1/respond')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'ACCEPTED' })).status).toBe(403);
  });
});
