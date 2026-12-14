import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, createLendable } from './setup.js';

const admin = request.agent(app);
const volunteer = request.agent(app);

const buggy = (features) => ({
  name: 'Test', model: 'T1', type: 'plooibuggy', brand: 'Thule', status: 'beschikbaar', zone: '1A', maxWeightKg: 22,
  maxRentalMonths: 12, features, compatibleWith: [], pricePerDay: 0, isNew: false,
});

before(async () => {
  await admin.post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'secret' });
  await volunteer.post('/api/login').send({ role: 'vrijwilliger', code: '075647' });
});

test('categories and features are admin-managed', async () => {
  const category = (await admin.post('/api/feature-categories').send({ name: 'Remmen' })).body;
  assert.equal((await admin.post('/api/feature-categories').send({ name: 'remmen' })).status, 400);

  const res = await admin.post('/api/features').send({ categoryId: category.id, label: 'Handrem', info: 'Uitleg' });
  assert.equal(res.status, 201);
  assert.deepEqual(res.body, {
    id: res.body.id, label: 'Handrem', info: 'Uitleg', categoryId: category.id, category: 'Remmen', buggyCount: 0,
  });
  assert.equal((await admin.post('/api/features').send({ categoryId: category.id, label: 'handrem' })).status, 400);
  assert.equal((await admin.delete(`/api/feature-categories/${category.id}`)).status, 409);

  assert.equal((await volunteer.get('/api/features')).status, 200);
  assert.equal((await volunteer.post('/api/features').send({ categoryId: category.id, label: 'X' })).status, 403);
});

test('buggies link features; deleting a feature unlinks it', async () => {
  const { id: categoryId } = (await admin.post('/api/feature-categories').send({ name: 'Kap' })).body;
  const a = (await admin.post('/api/features').send({ categoryId, label: 'Zonnekap' })).body;
  const b = (await admin.post('/api/features').send({ categoryId, label: 'Regenhoes' })).body;

  const created = await createLendable(admin, buggy([b.id, a.id]));
  assert.deepEqual(created.body.features, [a.id, b.id].sort((x, y) => x - y));
  assert.equal((await createLendable(admin, buggy([999999]))).status, 400);

  const filtered = (await admin.get(`/api/buggies?features=${a.id},${b.id}`)).body;
  assert.deepEqual(filtered.map((x) => x.id), [created.body.id]);

  const matched = (await volunteer.post('/api/match').send({ features: [a.id] })).body;
  assert.equal(matched.match.id, created.body.id);

  await admin.delete(`/api/features/${a.id}`);
  assert.deepEqual((await admin.get(`/api/buggies/${created.body.id}`)).body.features, [b.id]);
});

test('theme stays public', async () => {
  assert.equal((await request(app).get('/api/theme')).status, 200);
});
