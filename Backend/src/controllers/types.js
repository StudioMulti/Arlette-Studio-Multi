import ApiError from '../utils/ApiError.js';
import { validate, isNonEmptyString } from '../utils/validate.js';
import { typePrefix } from '../utils/codes.js';
import * as Types from '../models/types.js';

const givenPrefix = (v) => (typeof v === 'string' && v.trim() ? v.trim().toUpperCase() : null);

// Prefix (afkorting) = 2 letters, must be unique: given by the admin, or the first 2 letters of the name
async function readInput(body, id) {
  await validate(body, {
    name: (v, b) => !(isNonEmptyString(v) && (givenPrefix(b?.prefix) || typePrefix(v).length === 2))
      && 'Naam moet minstens 2 letters hebben',
    prefix: (v) => v !== undefined && v !== null && !(typeof v === 'string' && (!v.trim() || /^[A-Z]{2}$/i.test(v.trim())))
      && 'Afkorting moet 2 letters zijn',
  });
  const name = body.name.trim();
  const existing = await Types.findTypeByName(name);
  if (existing && existing.id !== id) throw ApiError.validation({ name: 'Dit type bestaat al' });

  const own = givenPrefix(body.prefix);
  const prefix = own ?? typePrefix(name);
  if (await Types.prefixTaken(prefix, id)) {
    throw ApiError.validation(own
      ? { prefix: `Afkorting "${prefix}" is al in gebruik` }
      : { name: `Een ander type begint al met "${prefix}": kies een afkorting` });
  }
  return { name, prefix };
}

async function getType(req) {
  const type = await Types.findType(Number(req.params.id));
  if (!type) throw ApiError.notFound('Type niet gevonden');
  return type;
}

export async function list(req, res) {
  res.json(await Types.listTypes());
}

export async function create(req, res) {
  const { name, prefix } = await readInput(req.body);
  res.status(201).json(await Types.createType(name, prefix));
}

export async function update(req, res) {
  const type = await getType(req);
  const { name, prefix } = await readInput(req.body, type.id);
  res.json(await Types.updateType(type.id, name, prefix));
}

// Passport checklist: subtitle + ordered parts
export async function updateChecklist(req, res) {
  const type = await getType(req);
  const { subtitle, parts } = req.body ?? {};
  await validate(req.body, {
    subtitle: (v) => {
      if (!isNonEmptyString(v)) return 'Ondertitel is verplicht';
      if (v.trim().length > 60) return 'Ondertitel mag maximaal 60 tekens hebben';
    },
    parts: (v) => {
      if (!Array.isArray(v) || v.length === 0) return 'Voeg minstens 1 onderdeel toe';
      if (v.length > 40) return 'Maximaal 40 onderdelen';
      if (!v.every(isNonEmptyString)) return 'Onderdelen mogen niet leeg zijn';
      if (v.some((p) => p.trim().length > 80)) return 'Een onderdeel mag maximaal 80 tekens hebben';
      const keys = v.map((p) => p.trim().toLowerCase());
      if (new Set(keys).size !== keys.length) return 'Elk onderdeel mag maar 1 keer voorkomen';
    },
  });
  res.json(await Types.updateChecklist(type.id, subtitle.trim(), parts.map((p) => p.trim())));
}

export async function remove(req, res) {
  const type = await getType(req);
  if (await Types.typeInUse(type.id)) {
    throw new ApiError('CONFLICT', 'Dit type wordt nog door een buggy gebruikt');
  }
  await Types.deleteType(type.id);
  res.status(204).end();
}
