import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, db, createLendable } from './setup.js';
import { addMonths, earliestStartDate } from '../src/utils/dates.js';
import { purgeOldRentals } from '../src/models/rentals.js';
import { setSetting } from '../src/models/settings.js';
import { orderPlaced, rentalStep } from '../src/services/notify.js';
import { outbox } from '../src/utils/mail.js';

const admin = request.agent(app);
const tech = request.agent(app);
const volunteer = request.agent(app);

const contact = { contactName: 'Sara Peeters', email: 'sara@example.com', phone: '+32470123456' };

// An order of `count` fresh buggies; resolves to the order id and its rental ids
async function placeOrder(count = 1) {
  const items = [];
  for (let i = 0; i < count; i++) {
    const { body } = await createLendable(admin, {
      name: 'Privacy', model: 'T1', type: 'plooibuggy', brand: 'Thule', status: 'beschikbaar', zone: '4A',
      maxWeightKg: 22, maxRentalMonths: 12, compatibleWith: [], pricePerDay: 2,
    });
    items.push({ buggyId: body.id, startDate: earliestStartDate(15), months: 1 });
  }
  const res = await volunteer.post('/api/orders').send({ ...contact, items });
  assert.equal(res.status, 201);
  return { id: res.body.id, rentalIds: res.body.items.map((i) => i.rentalId), items: res.body.items };
}

const cancel = (rentalId) => admin.patch(`/api/rentals/${rentalId}/status`).send({ status: 'geannuleerd' });
const erase = (id) => admin.delete(`/api/orders/${id}/personal-data`);

async function erasedOrder() {
  const order = await placeOrder();
  assert.equal((await cancel(order.rentalIds[0])).status, 200);
  assert.equal((await erase(order.id)).status, 204);
  return order;
}

before(async () => {
  await admin.post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'secret' });
  await tech.post('/api/login').send({ role: 'technieker', email: 'jens@example.com', password: 'secret' });
  await volunteer.post('/api/login').send({ role: 'vrijwilliger', code: '075647' });
  await setSetting('bufferDays', 15);
  await setSetting('arletteEmail', 'arlette@example.com');
});

const ENDPOINTS = [
  ['get', ''],
  ['get', '/export'],
  ['patch', ''],
  ['delete', '/personal-data'],
];

describe('access', () => {
  for (const [method, suffix] of ENDPOINTS) {
    test(`${method.toUpperCase()} /api/orders/:id${suffix} is admin only`, async () => {
      const { id } = await placeOrder();
      const call = (agent) => agent[method](`/api/orders/${id}${suffix}`).send(method === 'patch' ? { contactName: 'X' } : undefined);
      assert.equal((await call(request(app))).status, 401);
      for (const agent of [tech, volunteer]) {
        const res = await call(agent);
        assert.equal(res.status, 403);
        assert.equal(res.text.includes(contact.email), false);
      }
      const row = await db.get('SELECT contact_name, email FROM orders WHERE id = ?', id);
      assert.deepEqual({ ...row }, { contact_name: contact.contactName, email: contact.email });
    });

    test(`${method.toUpperCase()} /api/orders/:id${suffix} is 404 for an unknown order`, async () => {
      for (const id of ['999999', 'abc']) {
        const res = await admin[method](`/api/orders/${id}${suffix}`).send(method === 'patch' ? { contactName: 'X' } : undefined);
        assert.equal(res.status, 404, id);
      }
    });
  }

  test('a technieker keeps the order number in the werkplaats, but never gets the email', async () => {
    const { id, rentalIds } = await placeOrder();
    const res = await tech.get('/api/rentals');
    const own = res.body.find((r) => r.id === rentalIds[0]);
    assert.equal(own.orderId, id);
    assert.equal('email' in own, false);
    assert.equal(res.text.includes(contact.email), false);

    const full = (await admin.get('/api/rentals')).body.find((r) => r.id === rentalIds[0]);
    assert.equal(full.orderId, id);
    assert.equal(full.email, contact.email);
  });
});

describe('view and export', () => {
  test('shows the family, babytheek, volunteer and every rental', async () => {
    const { id: babytheekId } = await db.run("INSERT INTO babytheken (name, email, address) VALUES ('Babytheek Gent', '', '')");
    const { id, items } = await placeOrder(2);
    await db.run('UPDATE orders SET babytheek_id = ? WHERE id = ?', babytheekId, id);

    const res = await admin.get(`/api/orders/${id}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers['cache-control'], 'no-store');
    const { volunteer: by, createdAt, rentals, ...rest } = res.body;
    assert.deepEqual(rest, { id, ...contact, babytheek: 'Babytheek Gent', anonymisedAt: null });
    assert.equal(by.name, 'Jan Allen');
    assert.ok(!Number.isNaN(Date.parse(createdAt)));
    assert.deepEqual(rentals.map(({ buggy, ...r }) => r), items.map((i) => ({
      id: i.rentalId, startDate: i.startDate, endDate: i.endDate, months: 1, status: 'gereserveerd', price: i.price, returnedAt: null,
    })));
    assert.deepEqual(Object.keys(rentals[0].buggy), ['id', 'code', 'name']);
    assert.equal(rentals[0].buggy.id, items[0].buggyId);
  });

  test('an order without volunteer or babytheek has null for both', async () => {
    const { id } = await placeOrder();
    await db.run('UPDATE orders SET volunteer_id = NULL, babytheek_id = NULL WHERE id = ?', id);
    const { body } = await admin.get(`/api/orders/${id}`);
    assert.equal(body.volunteer, null);
    assert.equal(body.babytheek, null);
  });

  test('the export is the same data as a file', async () => {
    const { id } = await placeOrder();
    const res = await admin.get(`/api/orders/${id}/export`);
    assert.equal(res.status, 200);
    assert.equal(res.headers['content-disposition'], `attachment; filename=gegevens-bestelling-${id}.json`);
    assert.match(res.headers['content-type'], /^application\/json/);
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.equal(res.body.volunteer.name, 'Jan Allen');
    assert.deepEqual(res.body, (await admin.get(`/api/orders/${id}`)).body);
  });
});

describe('correction', () => {
  test('changes only the given fields, trimmed', async () => {
    const { id } = await placeOrder();
    const res = await admin.patch(`/api/orders/${id}`).send({ email: '  nieuw@example.com ' });
    assert.equal(res.status, 200);
    assert.deepEqual([res.body.contactName, res.body.email, res.body.phone], [contact.contactName, 'nieuw@example.com', contact.phone]);

    const both = await admin.patch(`/api/orders/${id}`).send({ contactName: 'Sara Janssens', phone: '+32470999999', total_price: 0, id: 1 });
    assert.deepEqual([both.body.id, both.body.contactName, both.body.email, both.body.phone], [id, 'Sara Janssens', 'nieuw@example.com', '+32470999999']);
    assert.deepEqual((await admin.get(`/api/orders/${id}`)).body, both.body);
  });

  test('refuses invalid input with the rules of a new order', async () => {
    const { id } = await placeOrder();
    const bad = { contactName: ' ', email: 'nope', phone: '0470' };
    const res = await admin.patch(`/api/orders/${id}`).send(bad);
    assert.equal(res.status, 400);
    const asNew = await admin.post('/api/orders').send({ ...bad, items: [] });
    assert.deepEqual(res.body.error.fields, asNew.body.error.fields);

    // One bad field: the good one isn't saved either
    const mixed = await admin.patch(`/api/orders/${id}`).send({ contactName: 'Goed', email: null });
    assert.equal(mixed.status, 400);
    assert.deepEqual(Object.keys(mixed.body.error.fields), ['email']);
    assert.equal((await admin.patch(`/api/orders/${id}`).send({})).status, 400);
    assert.equal((await admin.get(`/api/orders/${id}`)).body.contactName, contact.contactName);
  });
});

describe('erasure', () => {
  test('409 while any rental is running, nothing is erased', async () => {
    const { id, rentalIds: [first, second] } = await placeOrder(2);
    await db.run("UPDATE rentals SET status = 'afgerond' WHERE id = ?", first);
    for (const status of ['gereserveerd', 'klaar', 'opgehaald', 'terug']) {
      await db.run('UPDATE rentals SET status = ? WHERE id = ?', status, second);
      const res = await erase(id);
      assert.equal(res.status, 409, status);
      assert.match(res.body.error.message, /afgerond of geannuleerd/);
    }
    const { body } = await admin.get(`/api/orders/${id}`);
    assert.equal(body.email, contact.email);
    assert.equal(body.anonymisedAt, null);
  });

  test('erases the contact, keeps the rentals and prices, and can be repeated', async () => {
    const { id, rentalIds: [first, second] } = await placeOrder(2);
    await db.run("UPDATE rentals SET status = 'afgerond', returned_at = '2026-01-01' WHERE id = ?", first);
    await db.run("UPDATE rentals SET status = 'geannuleerd' WHERE id = ?", second);
    const other = await placeOrder();
    const before = (await admin.get(`/api/orders/${id}`)).body;
    const total = await db.get('SELECT total_price FROM orders WHERE id = ?', id);

    const res = await erase(id);
    assert.equal(res.status, 204);
    assert.equal(res.text, '');
    const { body: after } = await admin.get(`/api/orders/${id}`);
    assert.ok(after.anonymisedAt);
    assert.deepEqual(after, { ...before, contactName: 'Geanonimiseerd', email: '', phone: '', anonymisedAt: after.anonymisedAt });
    assert.deepEqual(await db.get('SELECT total_price FROM orders WHERE id = ?', id), total);
    const row = JSON.stringify(await db.get('SELECT * FROM orders WHERE id = ?', id));
    for (const value of Object.values(contact)) assert.equal(row.includes(value), false, value);

    assert.equal((await erase(id)).status, 204);
    assert.equal((await admin.get(`/api/orders/${id}`)).body.anonymisedAt, after.anonymisedAt, 'keeps the first date');
    assert.equal((await admin.get(`/api/orders/${other.id}`)).body.email, contact.email, 'other orders untouched');
  });

  test('409 when editing after erasure', async () => {
    const { id } = await erasedOrder();
    const res = await admin.patch(`/api/orders/${id}`).send({ contactName: 'Sara Peeters' });
    assert.equal(res.status, 409);
    assert.equal((await admin.get(`/api/orders/${id}`)).body.contactName, 'Geanonimiseerd');
  });

  test('sends no mail for an anonymised order, to nobody', async () => {
    const order = await placeOrder();
    await cancel(order.rentalIds[0]);
    outbox.length = 0;
    await orderPlaced(order.id);
    await rentalStep(order.rentalIds[0], 'geannuleerd');
    assert.ok(outbox.length > 0, 'mails before the erasure');

    await erase(order.id);
    outbox.length = 0;
    await orderPlaced(order.id);
    for (const step of ['klaar', 'opgehaald', 'terug', 'released', 'geannuleerd']) await rentalStep(order.rentalIds[0], step);
    assert.equal(outbox.length, 0);
  });

  test('the 24 month purge still removes an anonymised order', async () => {
    const { id, rentalIds } = await erasedOrder();
    const start = earliestStartDate(15);
    await purgeOldRentals(addMonths(start, 12));
    assert.ok(await db.get('SELECT id FROM orders WHERE id = ?', id), 'kept within 24 months');
    await purgeOldRentals(addMonths(start, 26));
    assert.equal(await db.get('SELECT id FROM rentals WHERE id = ?', rentalIds[0]), undefined);
    assert.equal(await db.get('SELECT id FROM orders WHERE id = ?', id), undefined);
  });
});
