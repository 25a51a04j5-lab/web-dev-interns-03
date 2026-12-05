const request = require('supertest');
const app = require('../src/app');
const authService = require('../src/services/authService');
const notificationRepository = require('../src/repositories/notificationRepository');
const userRepository = require('../src/repositories/userRepository');

const PASSWORD = 'Passw0rdOK';

async function createCandidate(email) {
  return authService.registerCandidate({ name: 'Candidate User', email, password: PASSWORD });
}

beforeEach(() => {
  userRepository._reset();
  notificationRepository._reset();
});

describe('Notification ownership', () => {
  test('candidate notification list is restricted to their recipient account', async () => {
    const first = await createCandidate('first-notification@example.com');
    const second = await createCandidate('second-notification@example.com');
    await notificationRepository.create({
      recipientId: first.user.id,
      eventType: 'OFFER_ISSUED',
      payload: { message: 'Your offer is ready.' },
    });
    await notificationRepository.create({
      recipientId: second.user.id,
      eventType: 'INTERVIEW_SCHEDULED',
      payload: { message: 'Your interview is scheduled.' },
    });

    const response = await request(app)
      .get('/api/notifications/mine')
      .set('Authorization', `Bearer ${first.token}`);

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(1);
    expect(response.body.data[0].recipient_id).toBe(first.user.id);
    expect(response.body.data[0].event_type).toBe('OFFER_ISSUED');
  });

  test('notification list requires authentication', async () => {
    expect((await request(app).get('/api/notifications/mine')).status).toBe(401);
  });
});
