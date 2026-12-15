// "Wachtwoord vergeten" for staff (email + password logins). Volunteers log in with a code and have no email.
import bcrypt from 'bcrypt';
import db from '../config/db.js';
import env from '../utils/env.js';
import ApiError from '../utils/ApiError.js';
import { validate, isEmail } from '../utils/validate.js';
import { checkPassword } from '../utils/password.js';
import { sendMail } from '../utils/mail.js';
import { deleteUserSessions } from '../models/sessions.js';
import { createPasswordReset, findPasswordResetUser, deleteUserPasswordResets, RESET_HOURS } from '../models/passwordResets.js';

// FRONTEND_URL may list several origins (CORS): links go to the first one
const frontendOrigin = () => env.frontend.url.split(',')[0].trim().replace(/\/+$/, '');

const INVALID_TOKEN = 'Deze link is ongeldig of verlopen. Vraag een nieuwe aan.';

/** Mails a reset link if a staff account has this email; does nothing otherwise. */
async function sendResetMail(email) {
  const user = await db.get("SELECT id, email FROM users WHERE role IN ('admin', 'technieker') AND email = ?", email);
  if (!user) return;

  const token = await createPasswordReset(user.id);
  const link = `${frontendOrigin()}/wachtwoord-herstellen?token=${token}`;
  await sendMail({
    to: [user.email],
    subject: 'Wachtwoord opnieuw instellen',
    text: [
      'Hallo,',
      '',
      'Er werd gevraagd om het wachtwoord van uw account opnieuw in te stellen. Kies een nieuw wachtwoord via deze link:',
      '',
      link,
      '',
      `De link is ${RESET_HOURS} uur geldig en werkt maar één keer.`,
      'Heeft u dit niet zelf gevraagd? Dan kunt u deze mail negeren; uw wachtwoord blijft ongewijzigd.',
    ].join('\n'),
  });
}

// Always 204 for a valid address. The lookup and the mail come after the response, so neither the answer
// nor how long it takes tells whether an account exists
export async function forgotPassword(req, res) {
  await validate(req.body, {
    email: (v) => !isEmail(v?.trim?.()) && 'Geldig e-mailadres is verplicht',
  });
  res.status(204).end();
  sendResetMail(req.body.email.trim().toLowerCase())
    .catch((err) => console.error('password reset mail failed:', err.message));
}

// Sets the new password and logs the account out everywhere; they log in again with the new password
export async function resetPassword(req, res) {
  await validate(req.body, {
    token: (v) => !(typeof v === 'string' && v.length > 0) && INVALID_TOKEN,
    newPassword: checkPassword,
  });
  const user = await findPasswordResetUser(req.body.token);
  if (!user) throw ApiError.validation({ token: INVALID_TOKEN });

  const passwordHash = await bcrypt.hash(req.body.newPassword, 12);
  await db.run('UPDATE users SET password_hash = ? WHERE id = ?', passwordHash, user.id);
  await deleteUserPasswordResets(user.id);
  await deleteUserSessions(user.id);
  res.status(204).end();
}
