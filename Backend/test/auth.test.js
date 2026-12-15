import { test } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { app } from './setup.js';

test('admin logs in and gets a session cookie', async () => {
  const agent = request.agent(app);
  const res = await agent.post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'secret' });

  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { id: 1, role: 'admin', firstName: 'Gwen', lastName: 'Admin', photo: null, email: 'gwen@example.com' });
  assert.match(res.headers['set-cookie'][0], /^sid=[a-f0-9]{64}; .*HttpOnly/);

  const me = await agent.get('/api/me');
  assert.equal(me.body.role, 'admin');
});

test('volunteer logs in with code', async () => {
  const res = await request(app).post('/api/login').send({ role: 'vrijwilliger', code: '075647' });
  assert.equal(res.status, 200);
  assert.equal(res.body.firstName, 'Jan');
  assert.equal(res.body.code, undefined);
});

test('wrong password is rejected', async () => {
  const res = await request(app).post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'nope' });
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'UNAUTHENTICATED');
});

test('an unknown email goes through bcrypt too and gets the same 401 as a wrong password', async (t) => {
  const compare = t.mock.method(bcrypt, 'compare');
  const login = (email) => request(app).post('/api/login').send({ role: 'admin', email, password: 'nope' });
  const wrongPassword = await login('gwen@example.com');
  const unknownEmail = await login('niemand@example.com');

  assert.equal(unknownEmail.status, 401);
  assert.equal(unknownEmail.status, wrongPassword.status);
  assert.deepEqual(unknownEmail.body, wrongPassword.body);
  assert.equal(compare.mock.callCount(), 2);
  // Same cost as the hashes the app makes, else the response time still differs
  assert.equal(bcrypt.getRounds(compare.mock.calls[1].arguments[1]), 12);
});

test('an unknown email is refused even when the password matches the dummy hash', async (t) => {
  t.mock.method(bcrypt, 'compare', async () => true);
  const res = await request(app).post('/api/login').send({ role: 'admin', email: 'niemand@example.com', password: 'x' });
  assert.equal(res.status, 401);
});

test('logout ends the session', async () => {
  const agent = request.agent(app);
  await agent.post('/api/login').send({ role: 'vrijwilliger', code: '075647' });
  assert.equal((await agent.post('/api/logout')).status, 204);
  assert.equal((await agent.get('/api/me')).status, 401);
});

test('volunteer cannot reach admin routes', async () => {
  const agent = request.agent(app);
  await agent.post('/api/login').send({ role: 'vrijwilliger', code: '075647' });
  const res = await agent.get('/api/volunteers');
  assert.equal(res.status, 403);
  assert.equal(res.body.error.code, 'FORBIDDEN');
});
