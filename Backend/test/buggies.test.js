import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, db, createLendable } from './setup.js';
import { raiseToMinimumPrice } from '../src/models/buggies.js';

const admin = request.agent(app);
const volunteer = request.agent(app);

const input = (overrides = {}) => ({
  intakeId: 'INT-001',
  name: 'Fox 5',
  type: 'onderstel',
  brand: 'bugaboo',
  model: 'Fox 5',
  color: 'grijs',
  seatType: 'omkeerbaar',
  status: 'beschikbaar',
  zone: '1A',
  maxWeightKg: 22,
  maxRentalMonths: 12,
  features: [],
  compatibleWith: [],
  pricePerDay: 0.5,
  description: 'Mooi exemplaar',
  isNew: false,
  ...overrides,
});

before(async () => {
  assert.equal((await admin.post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'secret' })).status, 200);
  assert.equal((await volunteer.post('/api/login').send({ role: 'vrijwilliger', code: '075647' })).status, 200);
});

describe('product fiche', () => {
  test('stores every fiche field, brand in its canonical spelling', async () => {
    const res = await createLendable(admin, input());
    assert.equal(res.status, 201);
    assert.equal(res.body.brand, 'Bugaboo');
    assert.equal(res.body.intakeId, 'INT-001');
    assert.equal(res.body.type, 'onderstel');
    assert.equal(res.body.seatType, 'omkeerbaar');
    assert.equal(res.body.pricePerDay, 0.5);
    assert.match(res.body.code, /^ONBUG\d{3}$/);
  });

  test('rejects unknown brand, type and colour', async () => {
    const res = await createLendable(admin, input({ brand: 'Nope', type: 'fiets', color: 'paars' }));
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.error.fields).sort(), ['brand', 'color', 'type']);
  });

  test('model is required', async () => {
    for (const model of ['', '  ', undefined]) {
      const res = await createLendable(admin, input({ model }));
      assert.deepEqual([res.status, Object.keys(res.body.error.fields)], [400, ['model']]);
    }
  });

  test('"past met" is mutual and cleaned up on delete', async () => {
    const a = (await createLendable(admin, input({ type: 'onderstel' }))).body;
    const b = (await createLendable(admin, input({ type: 'draagmand', compatibleWith: [a.id] }))).body;
    assert.deepEqual(b.compatibleWith, [a.id]);
    assert.deepEqual((await admin.get(`/api/buggies/${a.id}`)).body.compatibleWith, [b.id]);

    const list = await volunteer.get(`/api/buggies/${a.id}/compatible`);
    assert.deepEqual(list.body.map((x) => x.id), [b.id]);

    const self = await admin.put(`/api/buggies/${a.id}`).send(input({ compatibleWith: [a.id] }));
    assert.equal(self.status, 400);

    assert.equal((await admin.delete(`/api/buggies/${b.id}`)).status, 204);
    assert.deepEqual((await admin.get(`/api/buggies/${a.id}`)).body.compatibleWith, []);
  });
});

describe('brands', () => {
  test('seeded with the default list, admin-only changes', async () => {
    const res = await volunteer.get('/api/brands');
    assert.ok(res.body.some((b) => b.name === 'Bébé Confort'));
    assert.equal((await volunteer.post('/api/brands').send({ name: 'X' })).status, 403);
  });

  test('add, reject duplicate, rename carries over to buggies, delete only when unused', async () => {
    const brand = (await admin.post('/api/brands').send({ name: ' Joie ' })).body;
    assert.equal(brand.name, 'Joie');
    assert.equal((await admin.post('/api/brands').send({ name: 'joie' })).status, 400);

    const buggy = (await createLendable(admin, input({ brand: 'Joie' }))).body;
    assert.equal((await admin.delete(`/api/brands/${brand.id}`)).status, 409);

    const renamed = await admin.put(`/api/brands/${brand.id}`).send({ name: 'Joie Baby' });
    assert.equal(renamed.body.buggyCount, 1);
    assert.equal((await admin.get(`/api/buggies/${buggy.id}`)).body.brand, 'Joie Baby');

    await admin.delete(`/api/buggies/${buggy.id}`);
    assert.equal((await admin.delete(`/api/brands/${brand.id}`)).status, 204);
  });
});

describe('minimum price', () => {
  const settings = { bufferDays: 0, maxBufferDays: 112, maxRentalDays: 365 };

  test('lists, then raises buggies below a new minimum; rejects lower prices', async () => {
    const { body: cheap } = await createLendable(admin, input({ pricePerDay: 0.25 }));

    const check = await admin.get('/api/settings/below-minimum-price?price=1');
    assert.equal(check.status, 200);
    assert.ok(check.body.some((b) => b.id === cheap.id));

    assert.equal((await admin.put('/api/settings').send({ ...settings, minimumPrice: 1 })).status, 200);
    assert.equal((await admin.get(`/api/buggies/${cheap.id}`)).body.pricePerDay, 1);

    const low = await createLendable(admin, input({ pricePerDay: 0.5 }));
    assert.equal(low.status, 400);
    assert.ok(low.body.error.fields.pricePerDay);

    await admin.put('/api/settings').send({ ...settings, minimumPrice: 0 });
  });

  test('startup raises buggies stored below the minimum (seed, manual edit)', async () => {
    const { body: buggy } = await createLendable(admin, input({ pricePerDay: 2 }));
    await db.run('UPDATE buggies SET price_per_day = 50 WHERE id = ?', buggy.id);
    assert.ok((await raiseToMinimumPrice(150)) >= 1);
    assert.equal((await admin.get(`/api/buggies/${buggy.id}`)).body.pricePerDay, 1.5);
  });

  test('yearly check: a new minimum or a confirm sets the date, admin only', async () => {
    const today = new Date().toISOString().slice(0, 10);
    await db.run("DELETE FROM settings WHERE `key` = 'minimumPriceCheckedAt'");
    assert.equal((await admin.get('/api/settings')).body.minimumPriceCheckedAt, null);
    assert.equal((await volunteer.post('/api/settings/minimum-price/checked')).status, 403);
    assert.equal((await admin.post('/api/settings/minimum-price/checked')).body.minimumPriceCheckedAt, today);

    await db.run("DELETE FROM settings WHERE `key` = 'minimumPriceCheckedAt'");
    await admin.put('/api/settings').send({ ...settings, minimumPrice: 0.01 });
    assert.equal((await admin.get('/api/settings')).body.minimumPriceCheckedAt, today);
    await admin.put('/api/settings').send({ ...settings, minimumPrice: 0 });
  });

  test('check endpoint is admin only', async () => {
    assert.equal((await volunteer.get('/api/settings/below-minimum-price?price=1')).status, 403);
  });
});

describe('availability', () => {
  test('only available buggies are listed, shown to volunteers and lendable', async () => {
    const lent = (await createLendable(admin, input({ name: 'Lent' }))).body;
    await db.run("UPDATE buggies SET status = 'uitgeleend' WHERE id = ?", lent.id);
    const free = (await createLendable(admin, input({ name: 'Free' }))).body;
    const ids = (res) => res.body.map((b) => b.id);

    for (const agent of [admin, volunteer]) {
      const listed = ids(await agent.get('/api/buggies?includeLent=true&status=uitgeleend&status=beschikbaar'));
      assert.ok(listed.includes(free.id) && !listed.includes(lent.id));
    }
    assert.ok(ids(await admin.get('/api/buggies?all=true')).includes(lent.id));
    assert.ok(!ids(await volunteer.get('/api/buggies?all=true')).includes(lent.id));

    assert.equal((await volunteer.get(`/api/buggies/${lent.id}`)).status, 404);
    assert.equal((await admin.get(`/api/buggies/${lent.id}`)).status, 200);

    const order = await admin.post('/api/orders').send({
      contactName: 'Test', email: 'test@example.com', phone: '+32470123456', items: [{ buggyId: lent.id }],
    });
    assert.equal(order.body.error.fields['items.0.buggyId'], 'Deze buggy is niet beschikbaar');
  });
});
