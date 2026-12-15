import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from './setup.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

test('unknown route returns NOT_FOUND shape', async () => {
  const res = await request(app).get('/api/does-not-exist');
  assert.equal(res.status, 404);
  assert.deepEqual(Object.keys(res.body.error).sort(), ['code', 'message']);
  assert.equal(res.body.error.code, 'NOT_FOUND');
  // the message reaches customers: no method or URL in it
  assert.doesNotMatch(res.body.error.message, /does-not-exist|GET|\/api/);
});

test('unexpected errors outside development hide the real message', (t) => {
  t.mock.method(console, 'error', () => {});
  let status;
  let body;
  const res = {
    status(code) { status = code; return this; },
    json(data) { body = data; return this; },
  };
  errorHandler(new Error('SQLITE_ERROR: no such table: users'), {}, res, () => {});
  assert.equal(status, 500);
  assert.deepEqual(body, { error: { code: 'INTERNAL', message: 'Er ging iets mis' } });
});

test('validation errors include fields', async () => {
  const res = await request(app).post('/api/login').send({ role: 'vrijwilliger', code: '12' });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  assert.ok(res.body.error.fields.code);
});

test('malformed JSON is a validation error', async () => {
  const res = await request(app)
    .post('/api/login')
    .set('Content-Type', 'application/json')
    .send('{bad');
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});

test('protected route without cookie is UNAUTHENTICATED', async () => {
  const res = await request(app).get('/api/buggies');
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'UNAUTHENTICATED');
});

test('theme is public', async () => {
  const res = await request(app).get('/api/theme');
  assert.equal(res.status, 200);
});

// Bad input used to crash with a 500 instead of a field error
test('odd request bodies are validation errors, not crashes', async () => {
  const admin = request.agent(app);
  await admin.post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'secret' });

  const settings = await admin.put('/api/settings');
  assert.equal(settings.status, 400);
  assert.ok(settings.body.error.fields.bufferDays);
});

test('rate limit answers 429 TOO_MANY_REQUESTS with Retry-After', async () => {
  const { default: express } = await import('express');
  const { rateLimit } = await import('../src/middleware/rateLimit.js');
  const limited = express();
  limited.get('/', rateLimit({ max: 2, windowMs: 60000 }), (req, res) => res.status(204).end());
  limited.use(errorHandler);
  assert.equal((await request(limited).get('/')).status, 204);
  assert.equal((await request(limited).get('/')).status, 204);
  const res = await request(limited).get('/');
  assert.equal(res.status, 429);
  assert.equal(res.body.error.code, 'TOO_MANY_REQUESTS');
  assert.ok(Number(res.headers['retry-after']) > 0);
});
