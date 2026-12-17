import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from './setup.js';
import { up } from '../src/migrations/sqlite/32-buggy-categories.js';
import Database from 'better-sqlite3';

const admin = request.agent(app);
const tech = request.agent(app);
const URL = '/api/buggy-categories';

const buggy = (over = {}) => ({
  name: 'Test', model: 'T1', type: 'onderstel', brand: 'Thule', status: 'beschikbaar', zone: '1A', maxWeightKg: 22,
  maxRentalMonths: 12, compatibleWith: [], pricePerDay: 0, ...over,
});
const list = async () => (await admin.get(URL)).body;

before(async () => {
  await admin.post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'secret' });
  await tech.post('/api/login').send({ role: 'technieker', email: 'jens@example.com', password: 'secret' });
});

test('starts with the 7 filter options; only admins change the list', async () => {
  assert.deepEqual((await list()).map((c) => c.key).sort(), [
    'draagmand_onderstel', 'duo_mand_zitje', 'duo_manden', 'duo_tandem', 'duo_zitjes', 'plooibuggy', 'zitje_onderstel',
  ]);
  assert.equal((await tech.get(URL)).status, 200);
  assert.equal((await tech.post(URL).send({ name: 'Nieuw' })).status, 403);
  assert.equal((await request(app).get(URL)).status, 401);
});

test('add, rename and delete; the key stays the same after a rename', async () => {
  const added = await admin.post(URL).send({ name: '  Drieling (3 zitjes) ' });
  assert.equal(added.status, 201);
  assert.deepEqual(added.body, { id: added.body.id, name: 'Drieling (3 zitjes)', key: 'drieling_3_zitjes', buggyCount: 0 });

  for (const name of ['', '   ', 'x'.repeat(61), 'PLOOIBUGGY', undefined]) {
    const res = await admin.post(URL).send({ name });
    assert.equal(res.status, 400, String(name));
    assert.ok(res.body.error.fields.name);
  }
  // Another name, same key: numbered
  assert.equal((await admin.post(URL).send({ name: 'Drieling 3 zitjes' })).body.key, 'drieling_3_zitjes_2');

  const url = `${URL}/${added.body.id}`;
  const renamed = await admin.put(url).send({ name: 'Drieling' });
  assert.deepEqual([renamed.body.name, renamed.body.key], ['Drieling', 'drieling_3_zitjes']);
  assert.equal((await admin.put(url).send({ name: 'drieling' })).status, 200, 'own name, other case');
  assert.equal((await admin.put(url).send({ name: 'Plooibuggy' })).status, 400);
  assert.equal((await admin.delete(url)).status, 204);
  assert.equal((await admin.delete(url)).status, 404);
});

test('a deleted default gets its key back, so the Bouw je buggy tool finds it again', async () => {
  const tandem = (await list()).find((c) => c.key === 'duo_tandem');
  assert.equal((await admin.delete(`${URL}/${tandem.id}`)).status, 204);
  assert.equal((await admin.post(URL).send({ name: tandem.name })).body.key, 'duo_tandem');
});

test('a buggy can have several; one in use cannot be deleted', async () => {
  const keys = ['draagmand_onderstel', 'zitje_onderstel'];
  const created = await admin.post('/api/buggies').send(buggy({ categories: [...keys, keys[0]] }));
  assert.equal(created.status, 201);
  assert.deepEqual(created.body.categories, keys);

  const used = (await list()).find((c) => c.key === keys[0]);
  assert.equal(used.buggyCount, 1);
  assert.equal((await admin.delete(`${URL}/${used.id}`)).status, 409);

  const url = `/api/buggies/${created.body.id}`;
  const listed = (await admin.get('/api/buggies?all=true&status=intake')).body.find((b) => b.id === created.body.id);
  assert.deepEqual(listed.categories, keys);
  // Left out = unchanged
  assert.deepEqual((await admin.put(url).send(buggy({ status: 'intake' }))).body.categories, keys);
  assert.deepEqual((await admin.put(url).send(buggy({ status: 'intake', categories: [keys[1]] }))).body.categories, [keys[1]]);

  for (const categories of ['plooibuggy', ['bestaat_niet'], [1], null]) {
    const res = await admin.put(url).send(buggy({ status: 'intake', categories }));
    assert.equal(res.status, 400, JSON.stringify(categories));
    assert.ok(res.body.error.fields.categories);
  }
  // Deleting the buggy frees its categories
  assert.equal((await admin.delete(url)).status, 204);
  assert.equal((await list()).find((c) => c.key === keys[1]).buggyCount, 0);
});

test('a buggy without categories has an empty list', async () => {
  assert.deepEqual((await admin.post('/api/buggies').send(buggy())).body.categories, []);
});

test('migration: existing plooibuggies keep matching the "Plooibuggy" filter, others get nothing', () => {
  const old = new Database(':memory:');
  old.exec(`
    CREATE TABLE buggy_types (id INTEGER PRIMARY KEY, name TEXT);
    CREATE TABLE buggies (id INTEGER PRIMARY KEY, type_id INTEGER);
    INSERT INTO buggy_types VALUES (1, 'Plooibuggy'), (2, 'onderstel');
    INSERT INTO buggies VALUES (10, 1), (11, 2), (12, 1);
  `);
  up(old);
  assert.deepEqual(old.prepare(`
    SELECT l.buggy_id, c.filter_key FROM buggy_category_links l JOIN buggy_categories c ON c.id = l.category_id ORDER BY 1
  `).raw().all(), [[10, 'plooibuggy'], [12, 'plooibuggy']]);
  old.close();
});
