import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as nextTurn, setTimeout as delay } from 'node:timers/promises';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { app, db, BABYTHEEK_ID } from './setup.js';
import { outbox } from '../src/utils/mail.js';
import { createPasswordReset, findPasswordResetUser } from '../src/models/passwordResets.js';
import { forgotPassword } from '../src/controllers/passwordReset.js';

// POST /api/password/forgot and /api/password/reset.
// Own users so the seeded Gwen/Jens/Jan logins stay as other files expect them.
// The forgot endpoint allows 5 requests per IP per 15 minutes: this file makes exactly 5.
// Further tokens are made with the model directly, further forgot calls with the controller.

const OLD_PASSWORD = 'oudwachtwoord';
const NEW_PASSWORD = 'nieuwwachtwoord';
const RESET_EMAIL = 'reset-admin@example.com';
const ME_EMAIL = 'reset-tech@example.com';
const ids = {};

async function insertStaff(role, email) {
  const hash = await bcrypt.hash(OLD_PASSWORD, 4);
  const { id } = await db.run(
    'INSERT INTO users (role, first_name, last_name, email, password_hash) VALUES (?, ?, ?, ?, ?)',
    role, 'Reset', role, email, hash,
  );
  return id;
}

const login = (agent, email, password) => agent.post('/api/login').send({ role: 'admin', email, password });
const forgot = (email) => request(app).post('/api/password/forgot').send({ email });
const reset = (token, newPassword) => request(app).post('/api/password/reset').send({ token, newPassword });
const tokenOf = (mail) => mail.text.match(/\/wachtwoord-herstellen\?token=([0-9a-f]{64})\b/)?.[1];
const resetsOf = async (userId) => (await db.get('SELECT COUNT(*) AS n FROM password_resets WHERE user_id = ?', userId)).n;

// The mail is sent after the response
async function waitFor(condition) {
  const deadline = Date.now() + 5000;
  while (!condition()) {
    assert.ok(Date.now() < deadline, 'timed out waiting');
    await delay(5);
  }
}

/** Forgot request for an email without staff account; resolves once the lookup after the response is done too. */
async function forgotAndSettle(t, email) {
  const get = t.mock.method(db, 'get');
  const res = await forgot(email);
  await waitFor(() => get.mock.callCount() > 0);
  assert.equal(await get.mock.calls[0].result, undefined);
  await nextTurn();
  get.mock.restore();
  return res;
}

/** Calls the controller without the route's rate limit; returns the status it answered with. */
async function forgotDirect(email) {
  let status;
  const res = { status: (code) => ({ end: () => { status = code; } }) };
  await forgotPassword({ body: { email } }, res);
  return status;
}

function assertInvalidToken(res) {
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  assert.equal(res.body.error.fields.token, 'Deze link is ongeldig of verlopen. Vraag een nieuwe aan.');
}

before(async () => {
  ids.admin = await insertStaff('admin', RESET_EMAIL);
  ids.tech = await insertStaff('technieker', ME_EMAIL);
  // A volunteer never has an email login; even with one in the row they cannot be targeted
  ({ id: ids.volunteer } = await db.run(
    "INSERT INTO users (role, first_name, last_name, code, email, babytheek_id) VALUES ('vrijwilliger', 'Reset', 'Vrijwilliger', '564738', 'reset-vrijwilliger@example.com', ?)",
    BABYTHEEK_ID,
  ));
});

describe('POST /api/password/forgot', () => {
  test('an invalid email is 400 fields.email', async () => {
    const res = await forgot('geen-email');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    assert.ok(res.body.error.fields.email);
  });

  test('an unknown email is 204 and sends nothing', async (t) => {
    const sent = outbox.length;
    const res = await forgotAndSettle(t, 'niemand@example.com');
    assert.equal(res.status, 204);
    assert.equal(outbox.length, sent);
  });

  test('a vrijwilliger cannot be targeted: 204, no mail, no token', async (t) => {
    const sent = outbox.length;
    const res = await forgotAndSettle(t, 'reset-vrijwilliger@example.com');
    assert.equal(res.status, 204);
    assert.equal(outbox.length, sent);
    assert.equal(await resetsOf(ids.volunteer), 0);
  });

  test('the 204 does not wait for the token or the mail', async (t) => {
    const sent = outbox.length;
    const gate = Promise.withResolvers();
    const original = db.run;
    const run = t.mock.method(db, 'run', async (...args) => {
      await gate.promise;
      return original(...args);
    });
    assert.equal(await forgotDirect(ME_EMAIL), 204);
    await waitFor(() => run.mock.callCount() > 0);
    assert.equal(outbox.length, sent);

    gate.resolve();
    await waitFor(() => outbox.length > sent);
    assert.equal(outbox.at(-1).to, ME_EMAIL);
  });

  test('a failure after the 204 is logged, not thrown', async (t) => {
    const sent = outbox.length;
    const log = t.mock.method(console, 'error', () => {});
    t.mock.method(db, 'run', async () => { throw new Error('database weg'); });
    // node:test fails this file on an unhandled rejection
    assert.equal(await forgotDirect(ME_EMAIL), 204);
    await waitFor(() => log.mock.callCount() > 0);
    assert.match(log.mock.calls[0].arguments.join(' '), /database weg/);
    assert.equal(outbox.length, sent);
  });
});

describe('forgot and reset for a staff account', () => {
  const tokens = [];
  const agents = [request.agent(app), request.agent(app)];

  before(async () => {
    for (const agent of agents) assert.equal((await login(agent, RESET_EMAIL, OLD_PASSWORD)).status, 200);
  });

  test('a staff email is 204 and gets one mail with a 64-hex token link to the frontend', async () => {
    const sent = outbox.length;
    const res = await forgot(RESET_EMAIL);
    assert.equal(res.status, 204);
    await waitFor(() => outbox.length > sent);
    assert.equal(outbox.length, sent + 1);
    const mail = outbox.at(-1);
    assert.equal(mail.to, RESET_EMAIL);
    assert.equal(mail.subject, 'Wachtwoord opnieuw instellen');
    assert.match(mail.text, /http:\/\/localhost:5173\/wachtwoord-herstellen\?token=[0-9a-f]{64}/);
    assert.match(mail.text, /1 uur/);
    tokens.push(tokenOf(mail));

    // Only the hash is stored
    const row = await db.get('SELECT * FROM password_resets WHERE user_id = ?', ids.admin);
    assert.notEqual(row.token_hash, tokens[0]);
    assert.equal(row.token_hash.length, 64);
  });

  test('a new request (email trimmed, any case) replaces the previous token', async () => {
    const sent = outbox.length;
    const res = await forgot(`  ${RESET_EMAIL.toUpperCase()} `);
    assert.equal(res.status, 204);
    await waitFor(() => outbox.length > sent);
    tokens.push(tokenOf(outbox.at(-1)));
    assert.notEqual(tokens[1], tokens[0]);
    assert.equal(await resetsOf(ids.admin), 1);
    assertInvalidToken(await reset(tokens[0], NEW_PASSWORD));
  });

  test('a weak new password is 400 fields.newPassword and keeps the token', async () => {
    const res = await reset(tokens[1], 'kort');
    assert.equal(res.status, 400);
    assert.ok(res.body.error.fields.newPassword);
    assert.equal(res.body.error.fields.token, undefined);
    assert.equal(await resetsOf(ids.admin), 1);
  });

  test('the token sets the new password and logs the account out everywhere', async () => {
    assert.equal((await reset(tokens[1], NEW_PASSWORD)).status, 204);

    for (const agent of agents) assert.equal((await agent.get('/api/me')).status, 401);
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?', ids.admin)).n, 0);
    assert.equal(await resetsOf(ids.admin), 0);

    assert.equal((await login(request(app), RESET_EMAIL, OLD_PASSWORD)).status, 401);
    assert.equal((await login(request(app), RESET_EMAIL, NEW_PASSWORD)).status, 200);
  });

  test('a used token cannot be used again', async () => {
    assertInvalidToken(await reset(tokens[1], 'nogeenwachtwoord'));
  });
});

describe('POST /api/password/reset', () => {
  test('an expired token is 400 fields.token', async () => {
    const token = await createPasswordReset(ids.admin);
    await db.run('UPDATE password_resets SET expires_at = ? WHERE user_id = ?',
      new Date(Date.now() - 1000).toISOString(), ids.admin);
    assertInvalidToken(await reset(token, 'nogeenwachtwoord'));
  });

  test('a missing or unknown token is 400 fields.token', async () => {
    assertInvalidToken(await reset(undefined, 'nogeenwachtwoord'));
    assertInvalidToken(await reset('0'.repeat(64), 'nogeenwachtwoord'));
  });
});

describe('other password changes drop outstanding tokens', () => {
  test('PUT /api/me/password', async () => {
    const token = await createPasswordReset(ids.tech);
    const agent = request.agent(app);
    assert.equal((await login(agent, ME_EMAIL, OLD_PASSWORD)).status, 200);
    const res = await agent.put('/api/me/password').send({ currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(await resetsOf(ids.tech), 0);
    assert.equal(await findPasswordResetUser(token), undefined);
  });

  test('PUT /api/admins/:id with a password', async () => {
    const token = await createPasswordReset(ids.tech);
    const agent = request.agent(app);
    assert.equal((await login(agent, RESET_EMAIL, NEW_PASSWORD)).status, 200);
    const res = await agent.put(`/api/admins/${ids.tech}`).send({
      role: 'technieker', firstName: 'Reset', lastName: 'technieker', email: ME_EMAIL, password: 'derdewachtwoord',
    });
    assert.equal(res.status, 200);
    assert.equal(await findPasswordResetUser(token), undefined);
  });
});
