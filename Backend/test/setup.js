import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcrypt';
import { after } from 'node:test';

// Isolated database per test run; never the real database or SMTP server from .env
// (dotenv leaves variables that are already set alone, empty ones included)
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arlette-test-'));
Object.assign(process.env, {
  PORT: '0',
  NODE_ENV: 'test',
  BASE_URL: 'http://localhost',
  FRONTEND_URL: 'http://localhost:5173',
  DB_ENGINE: 'sqlite',
  DB_PATH: path.join(dir, 'test.db'),
  UPLOAD_DIR: path.join(dir, 'uploads'),
  SMTP_HOST: '',
  TRUST_PROXY: '',
});

const { default: app } = await import('../src/app.js');
const { default: db } = await import('../src/config/db.js');

await db.run(`
  INSERT INTO users (role, first_name, last_name, email, password_hash)
  VALUES ('admin', 'Gwen', 'Admin', 'gwen@example.com', ?)
`, await bcrypt.hash('secret', 4));
await db.run(`
  INSERT INTO users (role, first_name, last_name, email, password_hash)
  VALUES ('technieker', 'Jens', 'Tech', 'jens@example.com', ?)
`, await bcrypt.hash('secret', 4));
await db.run(`
  INSERT INTO users (role, first_name, last_name, code) VALUES ('vrijwilliger', 'Jan', 'Allen', '075647')
`);
// Every new volunteer needs a babytheek
const { id: BABYTHEEK_ID } = await db.run(
  "INSERT INTO babytheken (name, email, address) VALUES ('Babytheek Test', 'test@babytheek.example', '')",
);

// MySQL pool keeps the process alive
after(() => db.close());

export { app, db, BABYTHEEK_ID };

/**
 * Creates a buggy and passes its intake inspection with nothing to do, so it is beschikbaar.
 * Same shape as the POST response ({ status, body }), body read again after the intake.
 */
export async function createLendable(agent, input) {
  const res = await agent.post('/api/buggies').send(input);
  if (res.status !== 201) return res;
  const intake = await agent.post(`/api/buggies/${res.body.id}/inspection`).send({ needsRepair: false, needsCleaning: false });
  if (intake.status !== 200) throw new Error(`intake failed: ${intake.status} ${JSON.stringify(intake.body)}`);
  return { status: res.status, body: intake.body };
}
