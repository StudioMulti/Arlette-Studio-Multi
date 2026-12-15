import { before, describe, test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { app, db, BABYTHEEK_ID } from './setup.js';

// PUT /api/me, POST/DELETE /api/me/photo, PUT /api/me/email, PUT /api/me/password.
// Own users so the seeded Gwen/Jens/Jan logins stay as other files expect them.
// /api/login and the email/password endpoints each allow 10 attempts per IP: log in once per user.

const OLD_PASSWORD = 'oudwachtwoord';
const png = Buffer.from('89504e470d0a1a0a', 'hex');
const fileOf = (url) => path.join(process.env.UPLOAD_DIR, path.basename(url));
const uploads = () => (fs.existsSync(process.env.UPLOAD_DIR) ? fs.readdirSync(process.env.UPLOAD_DIR) : []);
const gone = async (file) => {
  for (let i = 0; i < 50 && fs.existsSync(file); i++) await new Promise((r) => setTimeout(r, 10));
  return !fs.existsSync(file);
};
const upload = (agent) =>
  agent.post('/api/me/photo').attach('image', png, { filename: 'me.png', contentType: 'image/png' });

async function insertStaff(role, email) {
  const hash = await bcrypt.hash(OLD_PASSWORD, 4);
  const { id } = await db.run(
    'INSERT INTO users (role, first_name, last_name, email, password_hash) VALUES (?, ?, ?, ?, ?)',
    role, 'Self', role, email, hash,
  );
  return id;
}

const loginStaff = (agent, email, password = OLD_PASSWORD) =>
  agent.post('/api/login').send({ role: 'admin', email, password });

const admin = request.agent(app);
const tech = request.agent(app);
const volunteer = request.agent(app);
const ids = {};

before(async () => {
  ids.admin = await insertStaff('admin', 'self-admin@example.com');
  ids.tech = await insertStaff('technieker', 'self-tech@example.com');
  await insertStaff('technieker', 'taken@example.com');
  ({ id: ids.volunteer } = await db.run(
    "INSERT INTO users (role, first_name, last_name, code, babytheek_id) VALUES ('vrijwilliger', 'Self', 'Vrijwilliger', '918273', ?)",
    BABYTHEEK_ID,
  ));

  assert.equal((await loginStaff(admin, 'self-admin@example.com')).status, 200);
  assert.equal((await loginStaff(tech, 'self-tech@example.com')).status, 200);
  assert.equal((await volunteer.post('/api/login').send({ role: 'vrijwilliger', code: '918273' })).status, 200);
});

describe('Me shape', () => {
  test('login and GET /api/me include photo and email (null email for a vrijwilliger)', async () => {
    const me = await admin.get('/api/me');
    assert.deepEqual(me.body, {
      id: ids.admin, role: 'admin', firstName: 'Self', lastName: 'admin', photo: null, email: 'self-admin@example.com',
    });
    const v = await volunteer.get('/api/me');
    assert.deepEqual(v.body, {
      id: ids.volunteer, role: 'vrijwilliger', firstName: 'Self', lastName: 'Vrijwilliger', photo: null, email: null,
    });
    assert.equal(v.body.code, undefined);
  });
});

describe('PUT /api/me', () => {
  for (const [role, agent] of [['admin', admin], ['technieker', tech], ['vrijwilliger', volunteer]]) {
    test(`${role} updates their own name (trimmed)`, async () => {
      const res = await agent.put('/api/me').send({ firstName: `  Nieuw ${role} `, lastName: ' Achter ' });
      assert.equal(res.status, 200);
      assert.equal(res.body.firstName, `Nieuw ${role}`);
      assert.equal(res.body.lastName, 'Achter');
      assert.equal(res.body.role, role);
      assert.deepEqual((await agent.get('/api/me')).body, res.body);
    });
  }

  test('rejects blank or missing names', async () => {
    const before = (await tech.get('/api/me')).body;
    const res = await tech.put('/api/me').send({ firstName: '   ' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    assert.deepEqual(Object.keys(res.body.error.fields).sort(), ['firstName', 'lastName']);
    assert.deepEqual((await tech.get('/api/me')).body, before);
  });

  test('ignores other fields: no role or email change through it', async () => {
    const res = await volunteer.put('/api/me').send({ firstName: 'Self', lastName: 'Vrijwilliger', role: 'admin', email: 'x@example.com' });
    assert.equal(res.status, 200);
    const row = await db.get('SELECT role, email FROM users WHERE id = ?', ids.volunteer);
    assert.deepEqual({ ...row }, { role: 'vrijwilliger', email: null });
  });
});

describe('own photo', () => {
  for (const [role, agent] of [['vrijwilliger', volunteer], ['technieker', tech]]) {
    test(`${role} uploads, replaces and deletes their photo`, async () => {
      const first = await upload(agent);
      assert.equal(first.status, 200);
      assert.match(first.body.photo, /^\/api\/uploads\/.+\.png$/);
      assert.ok(fs.existsSync(fileOf(first.body.photo)));
      assert.equal((await agent.get(first.body.photo)).status, 200, 'owner sees their photo');
      assert.equal((await agent.get('/api/me')).body.photo, first.body.photo);

      const second = await upload(agent);
      assert.equal(second.status, 200);
      assert.notEqual(second.body.photo, first.body.photo);
      assert.ok(await gone(fileOf(first.body.photo)));
      assert.ok(fs.existsSync(fileOf(second.body.photo)));

      const del = await agent.delete('/api/me/photo');
      assert.equal(del.status, 200);
      assert.equal(del.body.photo, null);
      assert.ok(await gone(fileOf(second.body.photo)));
      assert.equal((await agent.get('/api/me')).body.photo, null);
    });
  }

  test('a staff photo is hidden from a vrijwilliger, visible to an admin', async () => {
    const { body } = await upload(tech);
    assert.equal((await volunteer.get(body.photo)).status, 403);
    assert.equal((await admin.get(body.photo)).status, 200);
    await tech.delete('/api/me/photo');
  });

  test('deleting without a photo is fine', async () => {
    const res = await admin.delete('/api/me/photo');
    assert.equal(res.status, 200);
    assert.equal(res.body.photo, null);
  });

  test('wrong type or no file is refused and leaves nothing on disk', async () => {
    const before = uploads();
    const wrong = await admin.post('/api/me/photo')
      .attach('image', Buffer.from('x'), { filename: 'a.txt', contentType: 'text/plain' });
    assert.equal(wrong.status, 400);
    assert.ok(wrong.body.error.fields.image);
    const none = await admin.post('/api/me/photo');
    assert.equal(none.status, 400);
    assert.ok(none.body.error.fields.image);
    assert.deepEqual(uploads(), before);
  });
});

describe('anonymous', () => {
  test('every /api/me endpoint needs a login, and an anonymous upload never hits the disk', async () => {
    const anon = request(app);
    const before = uploads();
    const responses = [
      await anon.put('/api/me').send({ firstName: 'A', lastName: 'B' }),
      await upload(anon),
      await anon.delete('/api/me/photo'),
      await anon.put('/api/me/email').send({ email: 'a@example.com', currentPassword: OLD_PASSWORD }),
      await anon.put('/api/me/password').send({ currentPassword: OLD_PASSWORD, newPassword: 'nieuwwachtwoord' }),
    ];
    for (const res of responses) {
      assert.equal(res.status, 401);
      assert.equal(res.body.error.code, 'UNAUTHENTICATED');
    }
    assert.deepEqual(uploads(), before);
  });
});

describe('PUT /api/me/email', () => {
  test('a vrijwilliger has no email login: 403', async () => {
    const res = await volunteer.put('/api/me/email').send({ email: 'v@example.com', currentPassword: 'x' });
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'FORBIDDEN');
  });

  test('validates email and requires the current password', async () => {
    const res = await admin.put('/api/me/email').send({ email: 'geen-email' });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.error.fields).sort(), ['currentPassword', 'email']);
  });

  test('wrong current password: 400 on currentPassword, not 401', async () => {
    const res = await admin.put('/api/me/email').send({ email: 'nieuw@example.com', currentPassword: 'foutfout' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    assert.deepEqual(res.body.error.fields, { currentPassword: 'Huidig wachtwoord klopt niet' });
    assert.equal((await admin.get('/api/me')).body.email, 'self-admin@example.com');
  });

  test('an email taken by another user: 409', async () => {
    const res = await admin.put('/api/me/email').send({ email: ' Taken@Example.com ', currentPassword: OLD_PASSWORD });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'CONFLICT');
    assert.equal(res.body.error.message, 'Dit e-mailadres is al in gebruik');
  });

  test('changes the email (trimmed, lowercased)', async () => {
    const res = await admin.put('/api/me/email').send({ email: '  Self-Admin-2@Example.COM ', currentPassword: OLD_PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(res.body.email, 'self-admin-2@example.com');
    assert.equal(res.body.id, ids.admin);
    assert.equal((await admin.get('/api/me')).body.email, 'self-admin-2@example.com');
  });
});

describe('PUT /api/me/password', () => {
  test('a vrijwilliger has no password: 403', async () => {
    const res = await volunteer.put('/api/me/password').send({ currentPassword: 'x', newPassword: 'nieuwwachtwoord' });
    assert.equal(res.status, 403);
  });

  test('validates the new password with the account rules', async () => {
    const res = await tech.put('/api/me/password').send({ newPassword: 'kort' });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.error.fields).sort(), ['currentPassword', 'newPassword']);
    assert.equal(res.body.error.fields.newPassword, 'Wachtwoord moet minstens 8 tekens zijn');
  });

  test('wrong current password: 400 on currentPassword', async () => {
    const res = await tech.put('/api/me/password').send({ currentPassword: 'foutfout', newPassword: 'nieuwwachtwoord' });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body.error.fields, { currentPassword: 'Huidig wachtwoord klopt niet' });
  });

  test('changes the password, logs out other sessions, keeps this one', async () => {
    const other = request.agent(app);
    assert.equal((await loginStaff(other, 'self-tech@example.com')).status, 200);
    assert.equal((await other.get('/api/me')).status, 200);

    const res = await tech.put('/api/me/password').send({ currentPassword: OLD_PASSWORD, newPassword: 'nieuwwachtwoord' });
    assert.equal(res.status, 200);
    assert.equal(res.body.id, ids.tech);
    assert.equal(res.body.email, 'self-tech@example.com');

    assert.equal((await tech.get('/api/me')).status, 200, 'current session kept');
    assert.equal((await other.get('/api/me')).status, 401, 'other session logged out');

    assert.equal((await loginStaff(request(app), 'self-tech@example.com')).status, 401, 'old password no longer works');
    assert.equal((await loginStaff(request(app), 'self-tech@example.com', 'nieuwwachtwoord')).status, 200);
  });
});
