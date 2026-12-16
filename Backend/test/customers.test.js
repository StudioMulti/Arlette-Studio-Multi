import { before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, db, createLendable } from './setup.js';

const admin = request.agent(app);
const tech = request.agent(app);
const volunteer = request.agent(app);
let buggyId;

// Straight into the database: names, emails and dates a new order can't have
async function addOrder(contactName, email, createdAt, status = 'afgerond') {
  const { id } = await db.run(
    'INSERT INTO orders (contact_name, email, phone, created_at) VALUES (?, ?, ?, ?)',
    contactName, email, '+32470123456', createdAt,
  );
  await db.run(
    "INSERT INTO rentals (order_id, buggy_id, start_date, months, price, status) VALUES (?, ?, '2026-06-01', 1, 1560, ?)",
    id, buggyId, status,
  );
  return id;
}
const erase = async (id) => assert.equal((await admin.delete(`/api/orders/${id}/personal-data`)).status, 204);

before(async () => {
  await admin.post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'secret' });
  await tech.post('/api/login').send({ role: 'technieker', email: 'jens@example.com', password: 'secret' });
  await volunteer.post('/api/login').send({ role: 'vrijwilliger', code: '075647' });
  const { body } = await createLendable(admin, {
    name: 'Klant', model: 'T1', type: 'plooibuggy', brand: 'Thule', status: 'beschikbaar', zone: '4A',
    maxWeightKg: 22, maxRentalMonths: 12, compatibleWith: [], pricePerDay: 2,
  });
  buggyId = body.id;
});

beforeEach(async () => {
  await db.run('DELETE FROM rentals');
  await db.run('DELETE FROM orders');
});

test('admin only', async () => {
  const id = await addOrder('Sara Peeters', 'sara@example.com', '2026-01-01T10:00:00.000Z');
  for (const path of ['/api/customers', `/api/customers/${id}`]) {
    assert.equal((await request(app).get(path)).status, 401);
    for (const agent of [tech, volunteer]) {
      const res = await agent.get(path);
      assert.equal(res.status, 403);
      assert.equal(res.text.includes('sara@example.com'), false);
    }
  }
});

describe('list', () => {
  test('one row per email address, with the latest details first', async () => {
    const first = await addOrder('Sara Peeters', 'Sara@Example.com ', '2026-01-01T10:00:00.000Z');
    const other = await addOrder('Zoë Maes', 'zoe@example.com', '2026-02-01T10:00:00.000Z');
    const second = await addOrder('Tom Peeters', 'sara@example.com', '2026-03-01T10:00:00.000Z');
    const third = await addOrder('tom peeters', 'sara@example.com', '2026-02-15T10:00:00.000Z');

    const res = await admin.get('/api/customers');
    assert.equal(res.status, 200);
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.deepEqual(res.body, [
      {
        id: second, contactName: 'Tom Peeters', email: 'sara@example.com', phone: '+32470123456',
        otherNames: ['Sara Peeters'], orderIds: [second, third, first], lastOrderAt: '2026-03-01T10:00:00.000Z',
      },
      {
        id: other, contactName: 'Zoë Maes', email: 'zoe@example.com', phone: '+32470123456',
        otherNames: [], orderIds: [other], lastOrderAt: '2026-02-01T10:00:00.000Z',
      },
    ]);
  });

  test('erased orders are gone, the family keeps its other orders', async () => {
    const erased = await addOrder('Sara Peeters', 'sara@example.com', '2026-03-01T10:00:00.000Z');
    const kept = await addOrder('Sara Peeters', 'sara@example.com', '2026-01-01T10:00:00.000Z');
    const alone = await addOrder('Zoë Maes', 'zoe@example.com', '2026-02-01T10:00:00.000Z');
    await erase(erased);
    await erase(alone);
    const { body } = await admin.get('/api/customers');
    assert.deepEqual(body.map((c) => c.orderIds), [[kept]]);
    for (const id of [erased, alone]) assert.equal((await admin.get(`/api/customers/${id}`)).status, 404);
  });

  test('orders without an email are never put together', async () => {
    await addOrder('A', '', '2026-01-01T10:00:00.000Z');
    await addOrder('B', ' ', '2026-01-02T10:00:00.000Z');
    assert.deepEqual((await admin.get('/api/customers')).body.map((c) => c.contactName), ['B', 'A']);
  });
});

describe('one family', () => {
  test('holds its own orders only, whichever of its order ids is asked', async () => {
    const first = await addOrder('Sara Peeters', 'sara@example.com', '2026-01-01T10:00:00.000Z');
    const second = await addOrder('Sara Peeters', 'SARA@example.com', '2026-03-01T10:00:00.000Z');
    await addOrder('Zoë Maes', 'zoe@example.com', '2026-02-01T10:00:00.000Z');

    const res = await admin.get(`/api/customers/${first}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.equal(res.body.id, second);
    assert.deepEqual(res.body.orders.map((o) => o.id), [second, first]);
    assert.equal(res.body.orders[0].rentals[0].price, 15.6);
    assert.equal(res.text.includes('zoe@example.com'), false);
    assert.deepEqual((await admin.get(`/api/customers/${second}`)).body, res.body);
    assert.deepEqual(res.body.orders[1], (await admin.get(`/api/orders/${first}`)).body);
  });

  test('404 for an unknown family', async () => {
    for (const id of ['999999', 'abc']) assert.equal((await admin.get(`/api/customers/${id}`)).status, 404, id);
  });
});
