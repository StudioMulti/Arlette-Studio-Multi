import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, db, createLendable } from './setup.js';
import { earliestStartDate } from '../src/utils/dates.js';
import { setSetting } from '../src/models/settings.js';
import { outbox } from '../src/utils/mail.js';

const admin = request.agent(app);
const tech = request.agent(app);
const volunteer = request.agent(app);
let babytheekId;

const recipients = () => outbox.flatMap((m) => m.to.split(', ')).sort();
const advance = (id, status) => tech.patch(`/api/rentals/${id}/status`).send({ status });

async function rentOne() {
  const buggy = (await createLendable(admin, {
    name: 'Mail', model: 'T1', type: 'plooibuggy', brand: 'Thule', status: 'beschikbaar', zone: '1A',
    maxWeightKg: 22, maxRentalMonths: 12, features: [], compatibleWith: [], pricePerDay: 1, isNew: false,
  })).body;
  outbox.length = 0;
  const order = await volunteer.post('/api/orders').send({
    contactName: 'Klant', email: 'klant@example.com', phone: '+32470123456',
    items: [{ buggyId: buggy.id, startDate: earliestStartDate(15), months: 1 }],
  });
  assert.equal(order.status, 201);
  return { buggy, rentalId: order.body.items[0].rentalId };
}

async function returned() {
  const rent = await rentOne();
  for (const status of ['klaar', 'opgehaald', 'terug']) assert.equal((await advance(rent.rentalId, status)).status, 200);
  outbox.length = 0;
  return rent;
}

before(async () => {
  await admin.post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'secret' });
  await tech.post('/api/login').send({ role: 'admin', email: 'jens@example.com', password: 'secret' });
  await volunteer.post('/api/login').send({ role: 'vrijwilliger', code: '075647' });
  await setSetting('bufferDays', 15);
  await setSetting('arletteEmail', 'arlette@example.com');
});

test('babytheken CRUD is admin only and validates the email', async () => {
  assert.equal((await tech.get('/api/babytheken')).status, 403);
  const bad = await admin.post('/api/babytheken').send({ name: 'X', email: 'nope' });
  assert.equal(bad.status, 400);
  assert.ok(bad.body.error.fields.email);

  const created = await admin.post('/api/babytheken').send({ name: 'Babytheek A', email: 'a@bt.be', address: 'Straat 1' });
  assert.equal(created.status, 201);
  babytheekId = created.body.id;
  const updated = await admin.put(`/api/babytheken/${babytheekId}`).send({ name: 'Babytheek A', email: 'bt@bt.be', address: 'Straat 2' });
  assert.equal(updated.body.email, 'bt@bt.be');

  const temp = await admin.post('/api/babytheken').send({ name: 'Weg', email: 'weg@bt.be' });
  assert.equal((await admin.delete(`/api/babytheken/${temp.body.id}`)).status, 204);
  assert.deepEqual((await admin.get('/api/babytheken')).body.map((b) => b.name), ['Babytheek A', 'Babytheek Test']);

  const { id } = await db.get("SELECT id FROM users WHERE code = '075647'");
  const v = await admin.put(`/api/volunteers/${id}`).send({ firstName: 'Jan', lastName: 'Allen', babytheekId });
  assert.equal(v.body.babytheekId, babytheekId);
});

test('arletteEmail is an admin-only setting', async () => {
  assert.equal((await admin.get('/api/settings')).body.arletteEmail, 'arlette@example.com');
  assert.equal((await tech.get('/api/settings')).body.arletteEmail, undefined);
  assert.equal((await volunteer.get('/api/settings')).body.arletteEmail, undefined);
});

test('each rental step mails the right people', async () => {
  const { rentalId } = await rentOne();
  assert.deepEqual(recipients(), ['arlette@example.com', 'bt@bt.be', 'klant@example.com'], 'order');

  const step = async (status, expected) => {
    outbox.length = 0;
    assert.equal((await advance(rentalId, status)).status, 200);
    assert.deepEqual(recipients(), expected, status);
  };
  await step('klaar', ['bt@bt.be', 'klant@example.com']);
  await step('opgehaald', ['arlette@example.com', 'bt@bt.be', 'klant@example.com']);
  await step('terug', ['arlette@example.com', 'bt@bt.be', 'klant@example.com']);
});

test('the order mail to the klant holds an overview of the reservation', async () => {
  await rentOne();
  const mail = outbox.find((m) => m.to === 'klant@example.com');
  assert.match(mail.subject, /^Bevestiging reservatie #\d+$/);
  for (const part of ['Babytheek: Babytheek A, Straat 2', 'Vrijwilliger: Jan Allen', 'Mail (', '1 maand', '€1 per dag', 'Totaal: €', 'geen factuur']) {
    assert.ok(mail.text.includes(part), part);
  }
  assert.doesNotMatch(mail.text, /\{\w+\}/, 'no placeholder left');
});

test('cancelling mails klant, babytheek and Arlette', async () => {
  const { rentalId } = await rentOne();
  outbox.length = 0;
  assert.equal((await admin.patch(`/api/rentals/${rentalId}/status`).send({ status: 'geannuleerd' })).status, 200);
  assert.deepEqual(recipients(), ['arlette@example.com', 'bt@bt.be', 'klant@example.com']);
  assert.ok(outbox.every((m) => /geannuleerd/.test(m.subject)));
});

test('mail templates: admin only, edited text is used, reset restores the default', async () => {
  assert.equal((await tech.get('/api/mail-templates')).status, 403);
  const list = (await admin.get('/api/mail-templates')).body;
  assert.ok(list.some((t) => t.key === 'geannuleerd_klant'));
  assert.ok(list.find((t) => t.key === 'order_klant').placeholders.bon);

  const bad = await admin.put('/api/mail-templates/klaar_klant').send({ to: ['buurman'], subject: 'Hoi {bon}', body: '' });
  assert.equal(bad.status, 400);
  assert.match(bad.body.error.fields.subject, /\{bon\}/);
  assert.ok(bad.body.error.fields.body);
  assert.ok(bad.body.error.fields.to);
  assert.equal((await admin.put('/api/mail-templates/nope').send({ to: [], subject: 'a', body: 'b' })).status, 404);

  const saved = await admin.put('/api/mail-templates/klaar_klant').send({ to: ['klant'], subject: 'Klaar: {code}', body: 'Dag {klant}, {buggy} is klaar.' });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.custom, true);

  const { rentalId } = await rentOne();
  outbox.length = 0;
  await advance(rentalId, 'klaar');
  const mail = outbox.find((m) => m.to === 'klant@example.com');
  assert.match(mail.subject, /^Klaar: \S+$/);
  assert.equal(mail.text, 'Dag Klant, Mail is klaar.');

  const reset = await admin.delete('/api/mail-templates/klaar_klant');
  assert.equal(reset.body.custom, false);
  assert.equal(reset.body.subject, reset.body.defaultSubject);
});

test('mail templates: admins choose the recipients, none = not sent', async () => {
  const t = (await admin.get('/api/mail-templates')).body.find((x) => x.key === 'terug_staff');
  assert.deepEqual(t.to, ['babytheek', 'arlette']);
  assert.deepEqual(t.defaultTo, t.to);

  // Doubles and order do not matter
  const saved = await admin.put('/api/mail-templates/terug_staff').send({ to: ['arlette', 'arlette'], subject: t.subject, body: t.body });
  assert.deepEqual(saved.body.to, ['arlette']);
  assert.equal(saved.body.custom, true);
  const off = (await admin.get('/api/mail-templates')).body.find((x) => x.key === 'terug_klant');
  await admin.put('/api/mail-templates/terug_klant').send({ to: [], subject: off.subject, body: off.body });

  const { rentalId } = await rentOne();
  for (const status of ['klaar', 'opgehaald']) await advance(rentalId, status);
  outbox.length = 0;
  await advance(rentalId, 'terug');
  assert.deepEqual(recipients(), ['arlette@example.com']);

  // Back to the default recipients: nothing stored
  const back = await admin.put('/api/mail-templates/terug_staff').send({ to: ['babytheek', 'arlette'], subject: t.subject, body: t.body });
  assert.equal(back.body.custom, false);
  await admin.delete('/api/mail-templates/terug_klant');
});

test('inspection OK mails the babytheek once the buggy is beschikbaar', async () => {
  const direct = await returned();
  await tech.post(`/api/buggies/${direct.buggy.id}/inspection`).send({ needsRepair: false, needsCleaning: false });
  assert.deepEqual(recipients(), ['bt@bt.be']);

  // Cleaning first: no mail until the cleaning is done
  const dirty = await returned();
  await tech.post(`/api/buggies/${dirty.buggy.id}/inspection`).send({ needsRepair: false, needsCleaning: true });
  assert.equal(outbox.length, 0);
  await tech.patch(`/api/buggies/${dirty.buggy.id}/maintenance`).send({ cleaned: true });
  assert.deepEqual(recipients(), ['bt@bt.be']);

  // Already finished: releasing again sends nothing
  outbox.length = 0;
  await tech.patch(`/api/buggies/${dirty.buggy.id}/status`).send({ status: 'te_herstellen' });
  await tech.patch(`/api/buggies/${dirty.buggy.id}/status`).send({ status: 'beschikbaar' });
  assert.equal(outbox.length, 0);
});

test('a scrapped buggy sends no inspection mail', async () => {
  const { buggy } = await returned();
  await tech.post(`/api/buggies/${buggy.id}/inspection`).send({ needsRepair: true, needsCleaning: false, proposeScrap: true, scrapReason: 'Frame gebroken' });
  await admin.post(`/api/buggies/${buggy.id}/scrap`);
  assert.equal(outbox.length, 0);
});
