import ApiError from '../utils/ApiError.js';
import { validate, isNonEmptyString, isPositiveNumber } from '../utils/validate.js';
import {
  BUGGY_STATUSES, BUGGY_COLORS, SEAT_TYPES, LENDABLE_STATUS, MANUAL_STATUSES, RENTED_STATUSES,
  NEW_BUGGY_STATUS, INSPECTION_STATUSES,
} from '../constants/buggy.js';
import db from '../config/db.js';
import { finishReturnedRental } from '../models/rentals.js';
import { rentalStep } from '../services/notify.js';
import { findBrandByName } from '../models/brands.js';
import { findTypeByName } from '../models/types.js';
import { isFeatureIdList } from '../models/features.js';
import * as Buggies from '../models/buggies.js';
import { readSettings } from '../models/settings.js';
import { imageUrl, removeImageFile } from '../middleware/upload.js';
import { isStaff } from '../constants/roles.js';
import { formatEuros } from '../utils/money.js';

const toList = (value) =>
  [value].flat().filter(Boolean).flatMap((v) => String(v).split(',')).map((v) => v.trim()).filter(Boolean);

const parseBool = (value) => (value === 'true' ? true : value === 'false' ? false : undefined);

export const isLendable = (buggy) => buggy.status === LENDABLE_STATUS;

// Volunteers only ever see buggies a family can borrow right now.
// Scrapped buggies are only for admins (they can still undo it).
export function visibleFor(user, buggy) {
  if (buggy.status === 'afgeschreven') return user.role === 'admin';
  return isStaff(user) || isLendable(buggy);
}

const stripPrice = (value) => {
  if (Array.isArray(value)) return value.map(stripPrice);
  if (value && typeof value === 'object' && 'pricePerDay' in value) {
    const { pricePerDay, ...rest } = value;
    return rest;
  }
  return value;
};

/** Prices are for admins and volunteers: a technieker's buggy responses leave pricePerDay out. */
export function hidePriceForTechnieker(req, res, next) {
  if (req.user?.role === 'technieker') {
    const json = res.json.bind(res);
    res.json = (body) => json(stripPrice(body));
  }
  next();
}

async function getVisibleBuggy(req) {
  const buggy = await Buggies.findBuggy(Number(req.params.id));
  if (!buggy || !visibleFor(req.user, buggy)) throw ApiError.notFound('Buggy niet gevonden');
  return buggy;
}

const isOptionalString = (v) => v === undefined || typeof v === 'string';
const isOptionalOneOf = (list) => (v) => v === undefined || v === null || list.includes(v);

// Returns the input with brand and type in canonical spelling.
async function validateInput(body, id) {
  await validate(body, {
    intakeId: (v) => !isOptionalString(v) && 'Ongeldig intake-ID',
    name: (v) => !isNonEmptyString(v) && 'Naam is verplicht',
    type: async (v) => !(isNonEmptyString(v) && (await findTypeByName(v))) && 'Ongeldig buggytype',
    brand: async (v) =>
      (!isNonEmptyString(v) && 'Merk is verplicht') ||
      (!(await findBrandByName(v)) && 'Onbekend merk, voeg het eerst toe aan de merkenlijst'),
    model: (v) => !isNonEmptyString(v) && 'Model is verplicht',
    color: (v) => !isOptionalOneOf(BUGGY_COLORS)(v) && 'Ongeldige kleur',
    seatType: (v) => !isOptionalOneOf(SEAT_TYPES)(v) && 'Ongeldig type zitje',
    compatibleWith: async (v) =>
      !(Array.isArray(v) && v.every((x) => Number.isInteger(x) && x !== id) &&
        (await Buggies.existingIds([...new Set(v)])).length === new Set(v).size) && 'Ongeldige "past met" selectie',
    pricePerDay: async (v) => {
      const { minimumPrice } = await readSettings();
      return !(typeof v === 'number' && Number.isFinite(v) && v >= minimumPrice) &&
        `Prijs moet minstens ${formatEuros(minimumPrice)} zijn`;
    },
    description: (v) => !isOptionalString(v) && 'Ongeldige omschrijving',
    status: (v) => !BUGGY_STATUSES.includes(v) && 'Ongeldige status',
    zone: (v) => !isNonEmptyString(v) && 'Locatie is verplicht',
    maxWeightKg: (v) => !isPositiveNumber(v) && 'Maximaal gewicht moet een positief getal zijn',
    maxRentalMonths: (v) => !(Number.isInteger(v) && v > 0) && 'Maximale uitleentijd moet een positief geheel getal zijn',
    features: async (v) => !(await isFeatureIdList(v)) && 'Ongeldige kenmerken',
    isNew: (v) => typeof v !== 'boolean' && 'Kies of de buggy nieuw is',
  });
  return { ...body, brand: (await findBrandByName(body.brand)).name, type: (await findTypeByName(body.type)).name };
}

export async function list(req, res) {
  const { q, zone } = req.query;
  let statuses = toList(req.query.status).filter((s) => BUGGY_STATUSES.includes(s));

  // The volunteer catalogue (also when an admin views it) only lists buggies
  // that can be lent out. Only the staff buggy list (`all=true`) sees every status.
  if (!(isStaff(req.user) && parseBool(req.query.all))) {
    statuses = statuses.length ? statuses.filter((s) => s === LENDABLE_STATUS) : [LENDABLE_STATUS];
    if (!statuses.length) return res.json([]);
  } else {
    // Scrapped buggies only when an admin asks for them by status
    const listed = statuses.length ? statuses : BUGGY_STATUSES.filter((s) => s !== 'afgeschreven');
    statuses = listed.filter((s) => s !== 'afgeschreven' || req.user.role === 'admin');
    if (!statuses.length) return res.json([]);
  }

  res.json(await Buggies.listBuggies({
    q: q?.trim(),
    zone: zone?.trim(),
    statuses,
    features: toList(req.query.features).map(Number).filter(Number.isInteger),
    isNew: parseBool(req.query.isNew),
  }));
}

export async function show(req, res) {
  res.json(await getVisibleBuggy(req));
}

export async function related(req, res) {
  const buggy = await getVisibleBuggy(req);

  const scored = (await Buggies.listBuggies({ statuses: [LENDABLE_STATUS] }))
    .filter((other) => other.id !== buggy.id)
    .map((other) => ({
      other,
      score:
        other.features.filter((f) => buggy.features.includes(f)).length +
        (other.brand === buggy.brand ? 2 : 0),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);

  res.json(scored.slice(0, 4).map(({ other }) => other));
}

/** "Past met": the buggies this one fits with that can be lent out now (also for admins). */
export async function compatible(req, res) {
  const buggy = await getVisibleBuggy(req);
  res.json((await Buggies.findBuggies(buggy.compatibleWith)).filter(isLendable));
}

// Prices are set by admins: a technieker's new buggy gets the minimum price,
// an edit keeps the current one, whatever the request says.
async function withAllowedPrice(req, buggy) {
  if (req.user.role === 'admin') return req.body;
  const pricePerDay = buggy ? buggy.pricePerDay : (await readSettings()).minimumPrice;
  return { ...req.body, pricePerDay };
}

// Only beschikbaar, te herstellen and in reparatie are set by hand; the other statuses come from
// rentals (gereserveerd, uitgeleend), the inspection (te inspecteren) and scrapping.
const MANUAL_STATUS_ERROR = 'Status moet beschikbaar, te herstellen of in reparatie zijn';
const FLOW_STATUS_ERROR = 'Deze buggy zit in de verhuur, inspectie of is buiten gebruik: verander de status in de werkplaats';

const NOTHING_DONE = { repairDone: false, cleaningDone: false };

function checkManualStatus(next, current) {
  if (next === current) return;
  if (!MANUAL_STATUSES.includes(next)) throw ApiError.validation({ status: MANUAL_STATUS_ERROR });
  if (current && !MANUAL_STATUSES.includes(current)) throw new ApiError('CONFLICT', FLOW_STATUS_ERROR);
}

// Released: nothing left to do, and the rental it came back from is done.
// Sent for repair by hand: at least the repair is still to do.
// Returns the rentals that were finished, so the caller can mail their babytheek after the commit.
async function applyManualStatus(buggy, status) {
  if (status === LENDABLE_STATUS) {
    await Buggies.setBuggyState(buggy.id, { status, needsRepair: false, needsCleaning: false, ...NOTHING_DONE });
    return finishReturnedRental(buggy.id);
  } else {
    const nothingToDo = !buggy.needsRepair && !buggy.needsCleaning;
    await Buggies.setBuggyState(buggy.id, { status, ...(nothingToDo && { needsRepair: true, ...NOTHING_DONE }) });
    return [];
  }
}

// Inspection OK: the buggy is beschikbaar again after a rental, its babytheek gets a mail
async function mailReleased(rentalIds = []) {
  for (const id of rentalIds) await rentalStep(id, 'released');
}

// A new buggy always starts in intake, whatever status the request sends: it is inspected
// (repair/cleaning todo ticked) in the werkplaats before it joins the lendable buggies.
export async function create(req, res) {
  const body = { ...(await withAllowedPrice(req)), status: NEW_BUGGY_STATUS };
  const input = await validateInput(body);
  const buggy = await Buggies.createBuggy(input);
  await Buggies.setBuggyState(buggy.id, { needsRepair: true, needsCleaning: true, ...NOTHING_DONE });
  res.status(201).json(await Buggies.findBuggy(buggy.id));
}

export async function update(req, res) {
  const buggy = await getVisibleBuggy(req);
  const input = await validateInput(await withAllowedPrice(req, buggy), buggy.id);
  checkManualStatus(input.status, buggy.status);
  const released = await db.transaction(async () => {
    await Buggies.updateBuggy(buggy.id, input);
    return input.status !== buggy.status ? applyManualStatus(buggy, input.status) : [];
  });
  await mailReleased(released);
  res.json(await Buggies.findBuggy(buggy.id));
}

/** Quick status change from the dashboard's repair list. */
export async function setStatus(req, res) {
  const buggy = await getVisibleBuggy(req);
  await validate(req.body, { status: (v) => !MANUAL_STATUSES.includes(v) && MANUAL_STATUS_ERROR });
  checkManualStatus(req.body.status, buggy.status);
  await mailReleased(await db.transaction(() => applyManualStatus(buggy, req.body.status)));
  res.json(await Buggies.findBuggy(buggy.id));
}

const isBool = (v) => typeof v === 'boolean';

const SCRAP_REASON_MAX = 500;
const scrapReasonError = (v) =>
  (!isNonEmptyString(v) && 'Geef een reden om buiten gebruik te stellen')
  || (v.trim().length > SCRAP_REASON_MAX && `Maximaal ${SCRAP_REASON_MAX} tekens`);

async function inStatus(req, statuses, message) {
  const buggy = await getVisibleBuggy(req);
  if (!statuses.includes(buggy.status)) throw new ApiError('CONFLICT', message);
  return buggy;
}

/**
 * Inspection of a returned or new (intake) buggy: what still has to happen before it can go out again.
 * Nothing → beschikbaar; repair and/or cleaning → te_herstellen; proposeScrap → af_te_schrijven (an admin decides).
 */
export async function inspect(req, res) {
  await validate(req.body, {
    needsRepair: (v) => !isBool(v) && 'Kies of de buggy hersteld moet worden',
    needsCleaning: (v) => !isBool(v) && 'Kies of de buggy gekuist moet worden',
    proposeScrap: (v) => !(v === undefined || isBool(v)) && 'Ongeldige keuze',
    scrapReason: (v, body) => body?.proposeScrap === true && scrapReasonError(v),
  });
  const buggy = await inStatus(req, INSPECTION_STATUSES, 'Deze buggy wacht niet op een inspectie');
  const { needsRepair, needsCleaning, proposeScrap } = req.body;

  const released = await db.transaction(async () => {
    if (proposeScrap) {
      const scrapReason = req.body.scrapReason.trim();
      await Buggies.setBuggyState(buggy.id, {
        status: 'af_te_schrijven', needsRepair, needsCleaning, ...NOTHING_DONE, scrapReason,
        statusBeforeScrap: buggy.status,
      });
    } else if (needsRepair || needsCleaning) {
      await Buggies.setBuggyState(buggy.id, { status: 'te_herstellen', needsRepair, needsCleaning, ...NOTHING_DONE });
    } else {
      return applyManualStatus(buggy, LENDABLE_STATUS);
    }
    return [];
  });
  await mailReleased(released);
  res.json(await Buggies.findBuggy(buggy.id));
}

/** Marks repair and/or cleaning as done; once both are done the buggy is beschikbaar again. */
export async function maintenance(req, res) {
  await validate(req.body, {
    repaired: (v) => !(v === undefined || v === true) && 'Ongeldige keuze',
    cleaned: (v) => !(v === undefined || v === true) && 'Ongeldige keuze',
  });
  const buggy = await inStatus(req, ['te_herstellen', 'in_reparatie'], 'Deze buggy is niet in onderhoud');
  const needsRepair = buggy.needsRepair && !req.body.repaired;
  const needsCleaning = buggy.needsCleaning && !req.body.cleaned;

  const released = await db.transaction(async () => {
    if (!needsRepair && !needsCleaning) return applyManualStatus(buggy, LENDABLE_STATUS);
    await Buggies.setBuggyState(buggy.id, {
      needsRepair, needsCleaning,
      repairDone: buggy.repairDone || (buggy.needsRepair && !needsRepair),
      cleaningDone: buggy.cleaningDone || (buggy.needsCleaning && !needsCleaning),
    });
    return [];
  });
  await mailReleased(released);
  res.json(await Buggies.findBuggy(buggy.id));
}

/** Technieker or admin: this buggy isn't worth repairing. Only an admin scraps it. */
export async function proposeScrap(req, res) {
  await validate(req.body, { scrapReason: scrapReasonError });
  const buggy = await inStatus(req, [...INSPECTION_STATUSES, 'te_herstellen', 'in_reparatie'],
    'Alleen een buggy in inspectie of onderhoud kan buiten gebruik gesteld worden');
  await Buggies.setBuggyState(buggy.id, {
    status: 'af_te_schrijven', scrapReason: req.body.scrapReason.trim(), statusBeforeScrap: buggy.status,
  });
  res.json(await Buggies.findBuggy(buggy.id));
}

/**
 * Admin: keep the buggy after all. It goes back to where it was proposed from (intake, inspectie or onderhoud);
 * proposals from before that was stored go to te_herstellen.
 */
export async function rejectScrap(req, res) {
  const buggy = await inStatus(req, ['af_te_schrijven'], 'Deze buggy is niet buiten gebruik gesteld');
  const back = buggy.statusBeforeScrap ?? 'te_herstellen';
  await db.transaction(async () => {
    await Buggies.setBuggyState(buggy.id, { scrapReason: null, statusBeforeScrap: null });
    if (INSPECTION_STATUSES.includes(back)) await Buggies.setBuggyState(buggy.id, { status: back });
    else await applyManualStatus(buggy, back);
  });
  res.json(await Buggies.findBuggy(buggy.id));
}

/** Admin: scrap the buggy. It is deleted after SCRAPPED_RETENTION_DAYS; until then this can be undone. */
export async function scrap(req, res) {
  const buggy = await getVisibleBuggy(req);
  if (RENTED_STATUSES.includes(buggy.status)) {
    throw new ApiError('CONFLICT', 'Deze buggy is gereserveerd of uitgeleend');
  }
  if (buggy.status === 'afgeschreven') throw new ApiError('CONFLICT', 'Deze buggy is al afgeschreven');
  await db.transaction(async () => {
    await Buggies.setBuggyState(buggy.id, { status: 'afgeschreven', scrappedAt: new Date().toISOString() });
    await finishReturnedRental(buggy.id);
  });
  res.json(await Buggies.findBuggy(buggy.id));
}

/** Admin: undo a scrap before the buggy is deleted. */
export async function unscrap(req, res) {
  const buggy = await inStatus(req, ['afgeschreven'], 'Deze buggy is niet afgeschreven');
  await db.transaction(async () => {
    await Buggies.setBuggyState(buggy.id, { scrappedAt: null, scrapReason: null, statusBeforeScrap: null });
    await applyManualStatus(buggy, 'te_herstellen');
  });
  res.json(await Buggies.findBuggy(buggy.id));
}

export async function remove(req, res) {
  const buggy = await getVisibleBuggy(req);
  await Buggies.deleteBuggy(buggy.id);
  buggy.images.forEach(removeImageFile);
  res.status(204).end();
}

export async function addImage(req, res) {
  const buggy = await Buggies.findBuggy(Number(req.params.id));
  if (!buggy) {
    removeImageFile(req.file.filename);
    throw ApiError.notFound('Buggy niet gevonden');
  }
  res.json(await Buggies.setBuggyImages(buggy.id, [...buggy.images, imageUrl(req.file.filename)]));
}

export async function removeImage(req, res) {
  const buggy = await getVisibleBuggy(req);
  const index = Number(req.params.index);
  if (!Number.isInteger(index) || !buggy.images[index]) throw ApiError.notFound('Afbeelding niet gevonden');

  removeImageFile(buggy.images[index]);
  res.json(await Buggies.setBuggyImages(buggy.id, buggy.images.filter((_, i) => i !== index)));
}
