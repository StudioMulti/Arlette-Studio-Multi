import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, createLendable } from './setup.js';

const admin = request.agent(app);
let fox;
let bee;

const search = async (q) => {
  const res = await admin.get('/api/buggies').query({ q, all: 'true' });
  assert.equal(res.status, 200);
  return res.body.map((b) => b.id).sort((a, b) => a - b);
};

before(async () => {
  await admin.post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'secret' });
  const input = {
    type: 'onderstel', brand: 'bugaboo', status: 'beschikbaar', zone: '1A', maxWeightKg: 22,
    maxRentalMonths: 12, compatibleWith: [], pricePerDay: 0,
  };
  fox = (await createLendable(admin, { ...input, name: 'Fox', model: 'F', intakeId: 'IN-77' })).body;
  bee = (await createLendable(admin, { ...input, name: 'Bee', model: 'B', intakeId: 'IN-88' })).body;
});

test('finds a buggy by its code, part of it, intake id or database id', async () => {
  for (const q of [fox.code, fox.code.toLowerCase(), fox.code.slice(2), 'IN-77', `#${fox.id}`]) {
    assert.ok((await search(q)).includes(fox.id), q);
  }
  assert.deepEqual(await search(fox.code), [fox.id]);
});

test('finds by name and brand', async () => {
  assert.deepEqual(await search('fox'), [fox.id]);
  assert.deepEqual(await search('bugaboo'), [fox.id, bee.id]);
});

test('every word must match, each in any field', async () => {
  assert.deepEqual(await search('Bugaboo Fox'), [fox.id]);
  assert.deepEqual(await search(`bugaboo  ${bee.code}`), [bee.id]);
  assert.deepEqual(await search(`fox ${bee.code}`), []);
});
