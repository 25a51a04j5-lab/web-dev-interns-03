const request = require('supertest');
const app = require('../src/app');

const originalOrigins = process.env.FRONTEND_ORIGINS;

afterEach(() => {
  if (originalOrigins === undefined) delete process.env.FRONTEND_ORIGINS;
  else process.env.FRONTEND_ORIGINS = originalOrigins;
});

test('allows requests from explicitly configured frontend origins', async () => {
  process.env.FRONTEND_ORIGINS = 'https://ats.example.test, https://preview.example.test';

  const response = await request(app)
    .get('/api/health')
    .set('Origin', 'https://ats.example.test');

  expect(response.status).toBe(200);
  expect(response.headers['access-control-allow-origin']).toBe('https://ats.example.test');
  expect(response.headers.vary).toContain('Origin');
});

test('answers preflight for an allowed origin and rejects unlisted origins', async () => {
  process.env.FRONTEND_ORIGINS = 'https://ats.example.test';

  const allowed = await request(app)
    .options('/api/health')
    .set('Origin', 'https://ats.example.test')
    .set('Access-Control-Request-Method', 'GET')
    .set('Access-Control-Request-Headers', 'authorization,content-type');
  const denied = await request(app)
    .options('/api/health')
    .set('Origin', 'https://unlisted.example.test')
    .set('Access-Control-Request-Method', 'GET');

  expect(allowed.status).toBe(204);
  expect(allowed.headers['access-control-allow-headers']).toBe('Authorization, Content-Type');
  expect(denied.status).toBe(403);
  expect(denied.headers['access-control-allow-origin']).toBeUndefined();
});
