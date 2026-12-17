import bcrypt from 'bcrypt';
import db from '../config/db.js';
import ApiError from '../utils/ApiError.js';
import { validate, isNonEmptyString, isEmail } from '../utils/validate.js';
import { serializeUser } from '../utils/serialize.js';
import { STAFF_ROLES } from '../constants/roles.js';
import { deleteUserSessions } from '../models/sessions.js';
import { deleteUserPasswordResets } from '../models/passwordResets.js';
import { readSid } from '../middleware/auth.js';
import { removeImageFile } from '../middleware/upload.js';
import { checkPassword } from '../utils/password.js';

// Creates an email + password account: an admin (default) or a technieker
export async function create(req, res) {
  await validate(req.body, {
    role: (v) => !(v === undefined || STAFF_ROLES.includes(v)) && 'Rol moet admin of medewerker zijn',
    firstName: (v) => !isNonEmptyString(v) && 'Naam is verplicht',
    lastName: (v) => !isNonEmptyString(v) && 'Achternaam is verplicht',
    email: (v) => !isEmail(v?.trim?.()) && 'Geldig e-mailadres is verplicht',
    password: checkPassword,
  });
  const { firstName, lastName, password, role = 'admin' } = req.body;
  const email = req.body.email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);

  // Check after hashing to avoid a race
  if (await db.get('SELECT id FROM users WHERE email = ?', email)) {
    throw new ApiError('CONFLICT', 'Dit e-mailadres is al in gebruik');
  }
  const { id } = await db.run(`
    INSERT INTO users (role, first_name, last_name, email, password_hash) VALUES (?, ?, ?, ?, ?)
  `, role, firstName.trim(), lastName.trim(), email, passwordHash);
  res.status(201).json(serializeUser(await db.get('SELECT * FROM users WHERE id = ?', id)));
}

/** Email + password accounts (admins, techniekers) for the admin's account overview. Never the password hash. */
export async function list(req, res) {
  const rows = await db.all(
    "SELECT * FROM users WHERE role IN ('admin', 'technieker') ORDER BY role, first_name, last_name",
  );
  res.json(rows.map(serializeStaff));
}

const serializeStaff = (row) => ({ ...serializeUser(row), email: row.email });

async function findStaffOrFail(rawId) {
  const row = await db.get(
    "SELECT * FROM users WHERE id = ? AND role IN ('admin', 'technieker')",
    Number(rawId),
  );
  if (!row) throw ApiError.notFound('Account niet gevonden');
  return row;
}

// Edits an admin or technieker. Password is optional: left out keeps the current one.
// A new role or password logs that account out everywhere (except this request's own session).
export async function update(req, res) {
  const current = await findStaffOrFail(req.params.id);
  await validate(req.body, {
    role: (v) => !STAFF_ROLES.includes(v) && 'Rol moet admin of medewerker zijn',
    firstName: (v) => !isNonEmptyString(v) && 'Naam is verplicht',
    lastName: (v) => !isNonEmptyString(v) && 'Achternaam is verplicht',
    email: (v) => !isEmail(v?.trim?.()) && 'Geldig e-mailadres is verplicht',
    password: (v) => (v === undefined || v === '' ? undefined : checkPassword(v)),
  });
  const { role, firstName, lastName, password } = req.body;
  const email = req.body.email.trim().toLowerCase();

  // Also keeps the last admin: only an admin can get here, so a sole admin is always editing themself
  if (current.id === req.user.id && role !== current.role) {
    throw new ApiError('CONFLICT', 'Je kunt je eigen rol niet wijzigen');
  }
  const taken = await db.get('SELECT id FROM users WHERE email = ? AND id <> ?', email, current.id);
  if (taken) throw new ApiError('CONFLICT', 'Dit e-mailadres is al in gebruik');

  const passwordHash = password ? await bcrypt.hash(password, 12) : current.password_hash;
  await db.run(
    'UPDATE users SET role = ?, first_name = ?, last_name = ?, email = ?, password_hash = ? WHERE id = ?',
    role, firstName.trim(), lastName.trim(), email, passwordHash, current.id,
  );
  if (password || role !== current.role) await deleteUserSessions(current.id, readSid(req) ?? '');
  if (password) await deleteUserPasswordResets(current.id);

  res.json(serializeStaff(await db.get('SELECT * FROM users WHERE id = ?', current.id)));
}

// Sessions go by ON DELETE CASCADE; rentals and orders they placed keep volunteer_id = NULL
export async function remove(req, res) {
  const current = await findStaffOrFail(req.params.id);
  if (current.id === req.user.id) throw new ApiError('CONFLICT', 'Je kunt je eigen account niet verwijderen');
  await db.run('DELETE FROM users WHERE id = ?', current.id);
  if (current.photo) removeImageFile(current.photo);
  res.status(204).end();
}
