// Self-service for the logged-in user: own name and photo (any role), own email and password (staff only).
import bcrypt from 'bcrypt';
import db from '../config/db.js';
import ApiError from '../utils/ApiError.js';
import { validate, isNonEmptyString, isEmail } from '../utils/validate.js';
import { checkPassword } from '../utils/password.js';
import { serializeMe } from '../utils/serialize.js';
import { deleteUserSessions } from '../models/sessions.js';
import { deleteUserPasswordResets } from '../models/passwordResets.js';
import { readSid } from '../middleware/auth.js';
import { imageUrl, removeImageFile } from '../middleware/upload.js';

const findMe = (id) => db.get('SELECT * FROM users WHERE id = ?', id);
const sendMe = async (res, id) => res.json(serializeMe(await findMe(id)));

const requireCurrentPassword = (v) => !isNonEmptyString(v) && 'Huidig wachtwoord is verplicht';

// 400 (not 401): the frontend treats 401 as logged out
async function checkCurrentPassword(user, password) {
  if (!user.password_hash || !(await bcrypt.compare(password, user.password_hash))) {
    throw ApiError.validation({ currentPassword: 'Huidig wachtwoord klopt niet' });
  }
}

export async function updateMe(req, res) {
  await validate(req.body, {
    firstName: (v) => !isNonEmptyString(v) && 'Naam is verplicht',
    lastName: (v) => !isNonEmptyString(v) && 'Achternaam is verplicht',
  });
  await db.run('UPDATE users SET first_name = ?, last_name = ? WHERE id = ?',
    req.body.firstName.trim(), req.body.lastName.trim(), req.user.id);
  await sendMe(res, req.user.id);
}

// Replaces the previous photo
export async function setMyPhoto(req, res) {
  const current = await findMe(req.user.id);
  if (!current) {
    removeImageFile(req.file.filename);
    throw new ApiError('UNAUTHENTICATED', 'Je bent niet ingelogd');
  }
  await db.run('UPDATE users SET photo = ? WHERE id = ?', imageUrl(req.file.filename), current.id);
  if (current.photo) removeImageFile(current.photo);
  await sendMe(res, current.id);
}

export async function removeMyPhoto(req, res) {
  const { photo } = req.user;
  await db.run('UPDATE users SET photo = NULL WHERE id = ?', req.user.id);
  if (photo) removeImageFile(photo);
  await sendMe(res, req.user.id);
}

// Staff only: the email is their login
export async function updateMyEmail(req, res) {
  await validate(req.body, {
    email: (v) => !isEmail(v?.trim?.()) && 'Geldig e-mailadres is verplicht',
    currentPassword: requireCurrentPassword,
  });
  await checkCurrentPassword(req.user, req.body.currentPassword);
  const email = req.body.email.trim().toLowerCase();

  const taken = await db.get('SELECT id FROM users WHERE email = ? AND id <> ?', email, req.user.id);
  if (taken) throw new ApiError('CONFLICT', 'Dit e-mailadres is al in gebruik');
  await db.run('UPDATE users SET email = ? WHERE id = ?', email, req.user.id);
  await sendMe(res, req.user.id);
}

// Staff only. Logs this account out everywhere except the current session.
export async function updateMyPassword(req, res) {
  await validate(req.body, {
    currentPassword: requireCurrentPassword,
    newPassword: checkPassword,
  });
  await checkCurrentPassword(req.user, req.body.currentPassword);

  const passwordHash = await bcrypt.hash(req.body.newPassword, 12);
  await db.run('UPDATE users SET password_hash = ? WHERE id = ?', passwordHash, req.user.id);
  await deleteUserSessions(req.user.id, readSid(req) ?? '');
  await deleteUserPasswordResets(req.user.id);
  await sendMe(res, req.user.id);
}
