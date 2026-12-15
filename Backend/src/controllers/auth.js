import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import db from '../config/db.js';
import env from '../utils/env.js';
import ApiError from '../utils/ApiError.js';
import { validate, isNonEmptyString } from '../utils/validate.js';
import { serializeMe } from '../utils/serialize.js';
import { createSession, deleteSession, SESSION_DAYS } from '../models/sessions.js';
import { readSid } from '../middleware/auth.js';
import { STAFF_ROLES } from '../constants/roles.js';

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.server.environment === 'production',
  path: '/',
};

const badCredentials = () => new ApiError('UNAUTHENTICATED', 'Ongeldige inloggegevens');

// Compared against when the email is unknown, so the response time does not tell whether an account exists.
// Same cost as the real hashes (12).
const DUMMY_HASH = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);

async function findUser(body) {
  // Admins and techniekers share the email login; the account decides the role
  if (STAFF_ROLES.includes(body?.role)) {
    await validate(body, {
      email: (v) => !isNonEmptyString(v) && 'E-mailadres is verplicht',
      password: (v) => !isNonEmptyString(v) && 'Wachtwoord is verplicht',
    });
    const user = await db.get(
      "SELECT * FROM users WHERE role IN ('admin', 'technieker') AND email = ?",
      body.email.trim().toLowerCase(),
    );
    const matches = await bcrypt.compare(body.password, user?.password_hash ?? DUMMY_HASH);
    if (!user?.password_hash || !matches) throw badCredentials();
    return user;
  }

  if (body?.role === 'vrijwilliger') {
    await validate(body, {
      code: (v) => !(typeof v === 'string' && /^\d{6}$/.test(v)) && 'Code moet 6 cijfers zijn',
    });
    const user = await db.get("SELECT * FROM users WHERE role = 'vrijwilliger' AND code = ?", body.code);
    if (!user) throw badCredentials();
    return user;
  }

  throw ApiError.validation({ role: 'Rol moet admin, medewerker of vrijwilliger zijn' });
}

export async function login(req, res) {
  const user = await findUser(req.body);
  const sid = await createSession(user.id);
  res.cookie('sid', sid, { ...cookieOptions, maxAge: SESSION_DAYS * 86400000 });
  res.json(serializeMe(user));
}

export async function logout(req, res) {
  const sid = readSid(req);
  if (sid) await deleteSession(sid);
  res.clearCookie('sid', cookieOptions);
  res.status(204).end();
}

export function me(req, res) {
  res.json(serializeMe(req.user));
}
