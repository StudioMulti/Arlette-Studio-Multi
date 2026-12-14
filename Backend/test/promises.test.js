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
  assert.deepEqual(res.body, { texts: PROMISE_DEFAULTS, icon: null });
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
  assert.deepEqual(saved.body.texts, ['Op maat', 'Nagekeken']);
  assert.deepEqual((await volunteer.get('/api/promises')).body.texts, ['Op maat', 'Nagekeken']);
});

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';

test('promise icon: admin uploads an SVG, served with a script-blocking CSP; reset = checkmark', async () => {
  assert.equal((await volunteer.get('/api/promises/icon')).status, 404);
  assert.equal((await tech.put('/api/promises/icon').send({ svg: SVG })).status, 403);

  for (const svg of ['', '<html></html>', '<svg><circle/>', '<!DOCTYPE svg [<!ENTITY x "y">]><svg>&x;</svg>', 'a'.repeat(60 * 1024)]) {
    const bad = await admin.put('/api/promises/icon').send({ svg });
    assert.equal(bad.status, 400, svg.slice(0, 30));
  }

  const saved = await admin.put('/api/promises/icon').send({ svg: `<?xml version="1.0"?>\n${SVG}` });
  assert.equal(saved.status, 200);
  assert.match(saved.body.icon, /^\/api\/promises\/icon\?v=/);

  const icon = await volunteer.get(saved.body.icon);
  assert.equal(icon.status, 200);
  assert.match(icon.headers['content-type'], /^image\/svg\+xml/);
  assert.match(icon.headers['content-security-policy'], /default-src 'none'.*sandbox/);
  assert.match(String(icon.body ?? icon.text), /<circle/);

  const reset = await admin.delete('/api/promises/icon');
  assert.equal(reset.body.icon, null);
  assert.equal((await volunteer.get('/api/promises/icon')).status, 404);
});
