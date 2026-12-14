import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, db, createLendable } from './setup.js';

const admin = request.agent(app);
const tech = request.agent(app);

const input = (overrides = {}) => ({
  intakeId: '',
  name: 'Bee 6',
  type: 'plooibuggy',
  brand: 'Bugaboo',
  model: 'Bee 6',
  color: null,
  seatType: null,
  status: 'te_herstellen',
  zone: '1A',
  maxWeightKg: 22,
  maxRentalMonths: 12,
  features: [],
  compatibleWith: [],
  pricePerDay: 3,
  description: '',
  isNew: false,
  ...overrides,
});

before(async () => {
  assert.equal((await admin.post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'secret' })).status, 200);
  const login = await tech.post('/api/login').send({ role: 'admin', email: 'jens@example.com', password: 'secret' });
  assert.equal(login.status, 200);
  assert.equal(login.body.role, 'technieker');
});

describe('technieker', () => {
  test('logs in with the technieker role too', async () => {
    const res = await request(app).post('/api/login').send({ role: 'technieker', email: 'jens@example.com', password: 'secret' });
    assert.equal(res.status, 200);
  });

  test('sees every status, edits buggies but never sees or sets their price', async () => {
    const { minimumPrice } = (await admin.get('/api/settings')).body;
    assert.equal('minimumPrice' in (await tech.get('/api/settings')).body, false);

    const created = await createLendable(tech, input({ pricePerDay: 99 }));
    assert.equal(created.status, 201);
    assert.equal('pricePerDay' in created.body, false);
    assert.equal((await admin.get(`/api/buggies/${created.body.id}`)).body.pricePerDay, minimumPrice);

    const priced = await admin.put(`/api/buggies/${created.body.id}`).send(input({ pricePerDay: minimumPrice + 2 }));
    assert.equal(priced.body.pricePerDay, minimumPrice + 2);

    const edited = await tech.put(`/api/buggies/${created.body.id}`).send(input({ name: 'Bee 6 nieuw', pricePerDay: 0 }));
    assert.equal(edited.status, 200);
    assert.equal(edited.body.name, 'Bee 6 nieuw');
    assert.equal((await admin.get(`/api/buggies/${created.body.id}`)).body.pricePerDay, minimumPrice + 2);

    const all = await tech.get('/api/buggies?all=true');
    assert.ok(all.body.some((b) => b.id === created.body.id));
    assert.ok(all.body.every((b) => !('pricePerDay' in b)));
    assert.equal((await tech.get(`/api/buggies/${created.body.id}`)).status, 200);
  });

  test('cannot place orders', async () => {
    assert.equal((await tech.post('/api/orders').send({ items: [] })).status, 403);
  });

  test('switches repair statuses, but not to or from uitgeleend', async () => {
    const { body: buggy } = await createLendable(admin, input({ pricePerDay: 100 }));
    const set = (status) => tech.patch(`/api/buggies/${buggy.id}/status`).send({ status });

    assert.equal((await set('in_reparatie')).body.status, 'in_reparatie');
    assert.equal((await set('beschikbaar')).body.status, 'beschikbaar');
    assert.equal((await set('uitgeleend')).status, 400);

    await db.run("UPDATE buggies SET status = 'uitgeleend' WHERE id = ?", buggy.id);
    assert.equal((await set('te_herstellen')).status, 409);
  });

  test('cannot delete buggies', async () => {
    const { body: buggy } = await createLendable(admin, input({ pricePerDay: 100 }));
    assert.equal((await tech.delete(`/api/buggies/${buggy.id}`)).status, 403);
  });

  test('has no access to volunteers; reads brands and features but cannot change them', async () => {
    assert.equal((await tech.get('/api/volunteers')).status, 403, 'the list holds login codes');
    assert.equal((await tech.post('/api/volunteers').send({ firstName: 'A', lastName: 'B' })).status, 403);
    assert.equal((await tech.delete('/api/volunteers/1')).status, 403);

    assert.equal((await tech.get('/api/brands')).status, 200);
    assert.equal((await tech.post('/api/brands').send({ name: 'Nieuw' })).status, 403);
    assert.equal((await tech.get('/api/features')).status, 200);
    assert.equal((await tech.post('/api/features').send({ label: 'X' })).status, 403);
    assert.equal((await tech.post('/api/buggy-types').send({ name: 'x' })).status, 403);
  });

  test('has no access to settings, theme or accounts', async () => {
    assert.equal((await tech.put('/api/settings').send({})).status, 403);
    assert.equal((await tech.put('/api/theme').send({})).status, 403);
    assert.equal((await tech.get('/api/settings/below-minimum-price?price=1')).status, 403);
    assert.equal((await tech.post('/api/admins').send({})).status, 403);
  });

  test('dashboard: buggy counts only; admins also get account counts', async () => {
    const own = await tech.get('/api/dashboard');
    assert.equal(own.status, 200);
    assert.deepEqual(Object.keys(own.body), ['buggies']);

    const full = await admin.get('/api/dashboard');
    assert.equal(full.body.accounts.technieker, 1);
    assert.equal(full.body.accounts.vrijwilliger >= 1, true);
  });

  test('admin creates a technieker account', async () => {
    const body = { role: 'technieker', firstName: 'Lien', lastName: 'Peeters', email: 'lien@example.com', password: 'geheim123' };
    const res = await admin.post('/api/admins').send(body);
    assert.equal(res.status, 201);
    assert.equal(res.body.role, 'technieker');
    assert.equal((await admin.post('/api/admins').send({ ...body, email: 'x@example.com', role: 'baas' })).status, 400);
  });
});
