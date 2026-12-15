import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import './setup.js';
import { rateLimit, byEmail, byUser } from '../src/middleware/rateLimit.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { parseTrustProxy } from '../src/utils/env.js';

// A tiny app with one limited route, so these tests don't use up the real routes' limits
function limitedApp({ trustProxy = false, ...limit }) {
  const app = express();
  app.set('trust proxy', trustProxy);
  app.use(express.json());
  app.post('/', rateLimit(limit), (req, res) => res.status(204).end());
  app.use(errorHandler);
  return app;
}

const from = (app, ip, body = {}) => request(app).post('/').set('X-Forwarded-For', ip).send(body);

test('TRUST_PROXY: unset, false or 0 trusts nothing; a number is the proxy count; other text passes through', () => {
  assert.equal(parseTrustProxy(undefined), false);
  assert.equal(parseTrustProxy(''), false);
  assert.equal(parseTrustProxy('false'), false);
  assert.equal(parseTrustProxy('0'), false);
  assert.equal(parseTrustProxy(' 1 '), 1);
  assert.equal(parseTrustProxy('loopback'), 'loopback');
});

test('behind a trusted proxy every visitor gets their own IP limit', async () => {
  const app = limitedApp({ trustProxy: 1, max: 1, windowMs: 60000 });
  assert.equal((await from(app, '203.0.113.1')).status, 204);
  assert.equal((await from(app, '203.0.113.2')).status, 204);
  assert.equal((await from(app, '203.0.113.1')).status, 429);
});

test('without trust proxy a forged X-Forwarded-For is ignored', async () => {
  const app = limitedApp({ max: 1, windowMs: 60000 });
  assert.equal((await from(app, '203.0.113.1')).status, 204);
  assert.equal((await from(app, '203.0.113.2')).status, 429);
});

test('a per-email limit holds across IPs, ignores case and spaces, and skips requests without email', async () => {
  const app = limitedApp({ trustProxy: 1, max: 2, windowMs: 60000, key: byEmail });
  assert.equal((await from(app, '203.0.113.1', { email: 'jo@example.com' })).status, 204);
  assert.equal((await from(app, '203.0.113.2', { email: ' JO@example.com ' })).status, 204);
  const res = await from(app, '203.0.113.3', { email: 'jo@example.com' });
  assert.equal(res.status, 429);
  assert.equal(res.body.error.code, 'TOO_MANY_REQUESTS');
  assert.equal((await from(app, '203.0.113.3', { email: 'other@example.com' })).status, 204);
  assert.equal((await from(app, '203.0.113.3', { code: '123456' })).status, 204);
  assert.equal((await from(app, '203.0.113.3', { code: '123456' })).status, 204);
});

test('byUser counts per logged-in user', () => {
  assert.equal(byUser({ user: { id: 7 } }), 7);
  assert.equal(byUser({}), undefined);
});
