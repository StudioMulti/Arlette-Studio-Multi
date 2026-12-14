import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from './setup.js';
import { PROMISE_DEFAULTS } from '../src/constants/settings.js';

const admin = request.agent(app);
const tech = request.agent(app);
const volunteer = request.agent(app);

before(async () => {
  assert.equal((await admin.post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'secret' })).status, 200);
  assert.equal((await tech.post('/api/login').send({ role: 'technieker', email: 'jens@example.com', password: 'secret' })).status, 200);
  assert.equal((await volunteer.post('/api/login').send({ role: 'vrijwilliger', code: '075647' })).status, 200);
});

test('promises: design texts until an admin saves their own', async () => {
  const res = await volunteer.get('/api/promises');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, PROMISE_DEFAULTS);
  assert.equal((await request(app).get('/api/promises')).status, 401);
});

test('promises: only admins edit them; texts are trimmed and must not be empty', async () => {
  assert.equal((await tech.put('/api/promises').send(['x'])).status, 403);
  assert.equal((await volunteer.put('/api/promises').send(['x'])).status, 403);

  const empty = await admin.put('/api/promises').send(['Goed', '  ']);
  assert.equal(empty.status, 400);
  assert.deepEqual(Object.keys(empty.body.error.fields), ['promises.1']);
  assert.equal((await admin.put('/api/promises').send([])).status, 400);
  assert.equal((await admin.put('/api/promises').send({ a: 1 })).status, 400);

  const saved = await admin.put('/api/promises').send([' Op maat ', 'Nagekeken']);
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body, ['Op maat', 'Nagekeken']);
  assert.deepEqual((await volunteer.get('/api/promises')).body, ['Op maat', 'Nagekeken']);
});
