import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, createLendable } from './setup.js';

const admin = request.agent(app);

const buggy = (type, brand) => ({
  name: 'Test', model: 'T1', type, brand, status: 'beschikbaar', zone: '1A', maxWeightKg: 22,
  maxRentalMonths: 12, features: [], compatibleWith: [], pricePerDay: 0, isNew: false,
});

before(async () => {
  await admin.post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'secret' });
});

test('code is type prefix + brand short + per-brand counter', async () => {
  const brand = (await admin.post('/api/brands').send({ name: 'Codemerk', short: 'cmk' })).body;
  assert.equal(brand.short, 'CMK');

  const codes = [];
  for (const type of ['plooibuggy', 'Zitje', 'plooibuggy']) {
    const res = await createLendable(admin, buggy(type, 'codemerk'));
    assert.equal(res.status, 201);
    codes.push(res.body.code);
  }
  assert.deepEqual(codes, ['PLCMK001', 'ZICMK002', 'PLCMK003']);
});

test('brand short is derived when missing and must be unique', async () => {
  assert.equal((await admin.post('/api/brands').send({ name: 'Abcdef' })).body.short, 'AB1');
  assert.equal((await admin.post('/api/brands').send({ name: 'Q', short: 'CMK' })).status, 400);
  assert.equal((await admin.post('/api/brands').send({ name: 'Q', short: 'TOOLONG' })).status, 400);
  assert.equal((await admin.post('/api/brands').send({ name: 'Q', short: 'AB' })).status, 400);
});

test('brand PUT keeps, changes or refuses the short', async () => {
  const brand = (await admin.post('/api/brands').send({ name: 'Putmerk', short: 'PUT' })).body;
  const other = (await admin.post('/api/brands').send({ name: 'Andermerk', short: 'AND' })).body;
  const put = (body) => admin.put(`/api/brands/${brand.id}`).send(body);

  assert.equal((await put({ name: 'Putmerk 2' })).body.short, 'PUT');
  assert.equal((await put({ name: 'Putmerk 2', short: 'PUT' })).status, 200);
  assert.equal((await put({ name: 'Putmerk 2', short: 'xyz' })).body.short, 'XYZ');
  const taken = await put({ name: 'Putmerk 2', short: other.short });
  assert.equal(taken.status, 400);
  assert.ok(taken.body.error.fields.short);
});

test('types are managed like brands', async () => {
  const type = (await admin.post('/api/buggy-types').send({ name: 'Wandelwagen' })).body;
  assert.equal(type.prefix, 'WA');
  assert.equal((await admin.post('/api/buggy-types').send({ name: 'wagen' })).status, 400);

  const created = (await createLendable(admin, buggy('wandelwagen', 'Thule'))).body;
  assert.equal(created.type, 'Wandelwagen');
  assert.equal((await admin.delete(`/api/buggy-types/${type.id}`)).status, 409);

  await admin.put(`/api/buggy-types/${type.id}`).send({ name: 'Kinderwagen' });
  assert.equal((await admin.get(`/api/buggies/${created.id}`)).body.type, 'Kinderwagen');
  assert.equal((await createLendable(admin, buggy('fiets', 'Thule'))).status, 400);
});

test('a type can get its own afkorting (prefix)', async () => {
  const post = (body) => admin.post('/api/buggy-types').send(body);
  const own = await post({ name: 'Wandelbuggy', prefix: 'wb' });
  assert.equal(own.status, 201);
  assert.equal(own.body.prefix, 'WB');
  const clash = await post({ name: 'Wandelfiets' });
  assert.equal(clash.status, 201, 'derived WA, still free after the rename above');
  const taken = await post({ name: 'Iets', prefix: 'WB' });
  assert.deepEqual([taken.status, Object.keys(taken.body.error.fields)], [400, ['prefix']]);
  assert.equal((await post({ name: 'Iets', prefix: 'W1' })).status, 400);
  assert.equal((await post({ name: 'Iets', prefix: 'WBX' })).status, 400);
  const blank = await post({ name: 'Duo', prefix: ' ' });
  assert.equal(blank.body.prefix, 'DU', 'blank = derived');
});
