import db from '../config/db.js';
import ApiError from '../utils/ApiError.js';
import { validate, isNonEmptyString } from '../utils/validate.js';
import { serializeVolunteer } from '../utils/serialize.js';
import { uniqueCode } from '../utils/codes.js';
import { imageUrl, removeImageFile } from '../middleware/upload.js';
import { findBabytheek } from '../models/babytheken.js';

const find = (id) =>
  db.get("SELECT * FROM users WHERE id = ? AND role = 'vrijwilliger'", id);

async function findOrFail(id) {
  const row = await find(Number(id));
  if (!row) throw ApiError.notFound('Vrijwilliger niet gevonden');
  return row;
}

async function validateInput(body) {
  await validate(body, {
    firstName: (v) => !isNonEmptyString(v) && 'Naam is verplicht',
    lastName: (v) => !isNonEmptyString(v) && 'Achternaam is verplicht',
    municipality: (v) => v !== undefined && typeof v !== 'string' && 'Gemeente moet tekst zijn',
    babytheekId: async (v) => !(Number.isInteger(v) && (await findBabytheek(v))) && 'Kies een babytheek',
  });
}

export async function list(req, res) {
  const rows = await db.all("SELECT * FROM users WHERE role = 'vrijwilliger' ORDER BY first_name, last_name");
  res.json(rows.map(serializeVolunteer));
}

export async function create(req, res) {
  await validateInput(req.body);
  // The login code is always generated, never chosen: one format for everyone
  const { firstName, lastName, municipality = '', babytheekId } = req.body;
  const code = await uniqueCode(db, 'users', 'code', 6);

  const { id } = await db.run(`
    INSERT INTO users (role, first_name, last_name, code, municipality, babytheek_id) VALUES ('vrijwilliger', ?, ?, ?, ?, ?)
  `, firstName.trim(), lastName.trim(), code, municipality.trim(), babytheekId);
  res.status(201).json(serializeVolunteer(await find(id)));
}

export async function update(req, res) {
  const current = await findOrFail(req.params.id);
  await validateInput(req.body);
  const municipality = req.body.municipality ?? current.municipality;

  await db.run('UPDATE users SET first_name = ?, last_name = ?, municipality = ?, babytheek_id = ? WHERE id = ?',
    req.body.firstName.trim(), req.body.lastName.trim(), municipality.trim(), req.body.babytheekId, current.id);
  res.json(serializeVolunteer(await find(current.id)));
}

// Sessions are removed by ON DELETE CASCADE
export async function remove(req, res) {
  const { id, photo } = await findOrFail(req.params.id);
  await db.run('DELETE FROM users WHERE id = ?', id);
  if (photo) removeImageFile(photo);
  res.status(204).end();
}

// Replaces the previous photo
export async function setPhoto(req, res) {
  const current = await find(Number(req.params.id));
  if (!current) {
    removeImageFile(req.file.filename);
    throw ApiError.notFound('Vrijwilliger niet gevonden');
  }
  await db.run('UPDATE users SET photo = ? WHERE id = ?', imageUrl(req.file.filename), current.id);
  if (current.photo) removeImageFile(current.photo);
  res.json(serializeVolunteer(await find(current.id)));
}
