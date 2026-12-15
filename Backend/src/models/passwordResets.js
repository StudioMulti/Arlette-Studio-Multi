import crypto from 'node:crypto';
import db from '../config/db.js';

export const RESET_HOURS = 1;

export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

/** Replaces the user's outstanding reset tokens with a new one. Returns the plain token (only ever mailed). */
export async function createPasswordReset(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + RESET_HOURS * 3600000).toISOString();
  await deleteUserPasswordResets(userId);
  await db.run('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
    userId, hashToken(token), expiresAt);
  return token;
}

/** The staff user a valid (unexpired, unused) token belongs to, or undefined. */
export function findPasswordResetUser(token) {
  return db.get(`
    SELECT users.* FROM password_resets
    JOIN users ON users.id = password_resets.user_id
    WHERE password_resets.token_hash = ? AND password_resets.expires_at > ?
      AND users.role IN ('admin', 'technieker')
  `, hashToken(token), new Date().toISOString());
}

/** Called whenever the user's password changes: an older link must not set it again. */
export function deleteUserPasswordResets(userId) {
  return db.run('DELETE FROM password_resets WHERE user_id = ?', userId);
}

/** Deletes expired reset tokens. Returns how many. */
export async function purgeExpiredPasswordResets() {
  return (await db.run('DELETE FROM password_resets WHERE expires_at <= ?', new Date().toISOString())).changes;
}
