import { before, describe, test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { app, db, BABYTHEEK_ID } from './setup.js';

// Logged in once and shared: /api/login allows 10 attempts per IP
const admin = request.agent(app);
const volunteer = request.agent(app);

const countUsers = async () => (await db.get('SELECT COUNT(*) AS n FROM users')).n;
const create = (body, agent = admin) => agent.post('/api/volunteers').send({ babytheekId: BABYTHEEK_ID, ...body });

before(async () => {
  const a = await admin.post('/api/login').send({ role: 'admin', email: 'gwen@example.com', password: 'secret' });
  const v = await volunteer.post('/api/login').send({ role: 'vrijwilliger', code: '075647' });
  assert.equal(a.status, 200);
  assert.equal(v.status, 200);
});

describe('admin creates a vrijwilliger account', () => {
  test('without a code: one is generated and can be used to log in', async () => {
    const res = await create({ firstName: '  Sofie ', lastName: 'Peeters' });
    assert.equal(res.status, 201);
    assert.deepEqual(Object.keys(res.body).sort(), ['babytheekId', 'code', 'firstName', 'id', 'lastName', 'municipality', 'photo']);
    assert.equal(res.body.firstName, 'Sofie');
    assert.equal(res.body.lastName, 'Peeters');
    assert.match(res.body.code, /^\d{6}$/);

    const list = await admin.get('/api/volunteers');
    assert.deepEqual(list.body.find((v) => v.id === res.body.id), res.body);

    const login = await request(app).post('/api/login').send({ role: 'vrijwilliger', code: res.body.code });
    assert.equal(login.status, 200);
    assert.deepEqual(login.body, {
      id: res.body.id,
      role: 'vrijwilliger',
      firstName: 'Sofie',
      lastName: 'Peeters',
      photo: null,
      email: null,
    });
  });

  test('a code in the request is ignored: it is always generated', async () => {
    const res = await create({ firstName: 'Nora', lastName: 'Claes', code: '075647' });
    assert.equal(res.status, 201);
    assert.match(res.body.code, /^\d{6}$/);
    assert.notEqual(res.body.code, '075647');
  });

  const invalid = [
    ['empty body', { babytheekId: undefined }, ['babytheekId', 'firstName', 'lastName']],
    ['no babytheek', { firstName: 'Jan', lastName: 'Allen', babytheekId: null }, ['babytheekId']],
    ['unknown babytheek', { firstName: 'Jan', lastName: 'Allen', babytheekId: 9999 }, ['babytheekId']],
    ['blank first name', { firstName: '  ', lastName: 'Allen' }, ['firstName']],
    ['missing last name', { firstName: 'Jan' }, ['lastName']],
    ['non-text municipality', { firstName: 'Jan', lastName: 'Allen', municipality: 5 }, ['municipality']],
  ];
  for (const [label, body, fields] of invalid) {
    test(`rejects ${label}`, async () => {
      const total = (await countUsers());
      const res = await create(body);
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, 'VALIDATION_ERROR');
      assert.deepEqual(Object.keys(res.body.error.fields).sort(), fields);
      assert.equal((await countUsers()), total);
    });
  }

  test('only admins may create accounts', async () => {
    const total = (await countUsers());
    const body = { firstName: 'Piet', lastName: 'Maes' };
    assert.equal((await create(body, request(app))).status, 401);
    assert.equal((await create(body, volunteer)).status, 403);
    assert.equal((await countUsers()), total);
  });

  test('extra admin fields never produce an admin', async () => {
    const res = await create({ role: 'admin', name: 'Sneaky', password: 'geheim', firstName: 'An', lastName: 'Maes' });
    assert.equal(res.status, 201);
    const row = await db.get('SELECT role, email, password_hash FROM users WHERE id = ?', res.body.id);
    assert.deepEqual({ ...row }, { role: 'vrijwilliger', email: null, password_hash: null });
  });
});

describe('vrijwilliger profile', () => {
  const png = Buffer.from('89504e470d0a1a0a', 'hex');
  const upload = (id, agent = admin) =>
    agent.post(`/api/volunteers/${id}/photo`).attach('image', png, { filename: 'a.png', contentType: 'image/png' });
  const fileOf = (url) => path.join(process.env.UPLOAD_DIR, path.basename(url));
  const uploads = () => fs.readdirSync(process.env.UPLOAD_DIR);
  const gone = async (file) => {
    for (let i = 0; i < 50 && fs.existsSync(file); i++) await new Promise((r) => setTimeout(r, 10));
    return !fs.existsSync(file);
  };

  test('municipality is trimmed, kept when omitted, and can be changed or cleared', async () => {
    const { body } = await create({ firstName: 'Lot', lastName: 'Wouters', municipality: ' Molenbeek ' });
    assert.equal(body.municipality, 'Molenbeek');
    const put = (extra) => admin.put(`/api/volunteers/${body.id}`).send({ firstName: 'Lot', lastName: 'Wouters', babytheekId: BABYTHEEK_ID, ...extra });
    assert.equal((await put({})).body.municipality, 'Molenbeek');
    assert.equal((await put({ municipality: 'Jette' })).body.municipality, 'Jette');
    assert.equal((await put({ municipality: '' })).body.municipality, '');
  });

  test('photo is visible to admin and owner only; buggy images to all users', async () => {
    const { body } = await create({ firstName: 'Pia', lastName: 'Privé' });
    const url = (await upload(body.id)).body.photo;
    const owner = request.agent(app);
    await owner.post('/api/login').send({ role: 'vrijwilliger', code: body.code });
    assert.equal((await request(app).get(url)).status, 401);
    assert.equal((await volunteer.get(url)).status, 403);
    assert.equal((await owner.get(url)).status, 200);
    assert.equal((await admin.get(url)).status, 200);

    fs.writeFileSync(path.join(process.env.UPLOAD_DIR, 'buggy.png'), png);
    assert.equal((await request(app).get('/api/uploads/buggy.png')).status, 401);
    assert.equal((await volunteer.get('/api/uploads/buggy.png')).status, 200);
  });

  test('photo is stored, replaced and deleted with the account', async () => {
    const { body } = await create({ firstName: 'Bo', lastName: 'Foto' });
    assert.equal(body.photo, null);
    const first = await upload(body.id);
    assert.equal(first.status, 200);
    assert.match(first.body.photo, /^\/api\/uploads\/.+\.png$/);
    assert.ok(fs.existsSync(fileOf(first.body.photo)));

    const second = await upload(body.id);
    assert.ok(await gone(fileOf(first.body.photo)));
    assert.ok(fs.existsSync(fileOf(second.body.photo)));

    assert.equal((await admin.delete(`/api/volunteers/${body.id}`)).status, 204);
    assert.ok(await gone(fileOf(second.body.photo)));
  });

  test('photo upload is refused for other roles, unknown ids and wrong types', async () => {
    const { body } = await create({ firstName: 'Bo', lastName: 'Foto' });
    const before = uploads();
    assert.equal((await volunteer.post(`/api/volunteers/${body.id}/photo`)).status, 403);
    const wrong = await admin.post(`/api/volunteers/${body.id}/photo`)
      .attach('image', Buffer.from('x'), { filename: 'a.txt', contentType: 'text/plain' });
    assert.equal(wrong.status, 400);
    assert.ok(wrong.body.error.fields.image);
    assert.deepEqual(uploads(), before);

    assert.equal((await upload(99999)).status, 404);
    for (let i = 0; i < 50 && uploads().length > before.length; i++) await new Promise((r) => setTimeout(r, 10));
    assert.deepEqual(uploads(), before);
  });
});

describe('admin creates an admin account', () => {
  const input = { firstName: ' Kiara ', lastName: 'Test', email: 'kiara@example.com', password: 'geheim123' };
  const createAdmin = (body, agent = admin) => agent.post('/api/admins').send(body);

  test('the new admin can log in and the password never leaves the server', async () => {
    const res = await createAdmin(input);
    assert.equal(res.status, 201);
    assert.deepEqual(res.body, { id: res.body.id, role: 'admin', firstName: 'Kiara', lastName: 'Test' });

    const row = await db.get('SELECT * FROM users WHERE id = ?', res.body.id);
    assert.equal(row.role, 'admin');
    assert.equal(row.code, null);
    assert.ok(await bcrypt.compare(input.password, row.password_hash));

    const agent = request.agent(app);
    const login = await agent.post('/api/login').send({ role: 'admin', email: 'kiara@example.com', password: input.password });
    assert.equal(login.status, 200);
    assert.equal((await agent.get('/api/volunteers')).status, 200);
  });

  test('admins are not listed as vrijwilligers', async () => {
    const list = await admin.get('/api/volunteers');
    assert.ok(!list.body.some((v) => v.firstName === 'Kiara'));
  });

  const invalid = [
    ['empty body', {}, ['email', 'firstName', 'lastName', 'password']],
    ['invalid email', { ...input, email: 'geen-mail' }, ['email']],
    ['short password', { ...input, password: 'kort' }, ['password']],
    ['password over 72 bytes', { ...input, password: 'é'.repeat(40) }, ['password']],
    ['non-text password', { ...input, password: 12345678 }, ['password']],
  ];
  for (const [label, body, fields] of invalid) {
    test(`rejects ${label}`, async () => {
      const total = (await countUsers());
      const res = await createAdmin(body);
      assert.equal(res.status, 400);
      assert.deepEqual(Object.keys(res.body.error.fields).sort(), fields);
      assert.equal((await countUsers()), total);
    });
  }

  test('rejects an email that is already in use', async () => {
    const total = (await countUsers());
    const res = await createAdmin({ ...input, email: 'Gwen@example.com' });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'CONFLICT');
    assert.equal((await countUsers()), total);
  });

  test('only admins may create admins', async () => {
    const total = (await countUsers());
    const body = { ...input, email: 'indringer@example.com' };
    assert.equal((await createAdmin(body, request(app))).status, 401);
    assert.equal((await createAdmin(body, volunteer)).status, 403);
    assert.equal((await countUsers()), total);
  });
});
