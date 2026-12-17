export const BUGGY_STATUSES = [
  'beschikbaar',
  'gereserveerd',    // ordered, waiting to be prepped and picked up
  'uitgeleend',
  'te_inspecteren',  // back from a family, not checked yet
  'te_herstellen',   // needs repair and/or cleaning (needs_repair / needs_cleaning)
  'in_reparatie',
  'af_te_schrijven', // a technieker proposes scrapping, an admin decides
  'afgeschreven',    // scrapped by an admin, deleted after SCRAPPED_RETENTION_DAYS
  'intake',          // new, not checked yet: same inspection as te_inspecteren
];

// Every new buggy starts here and goes through the werkplaats intake before it can be lent out
export const NEW_BUGGY_STATUS = 'intake';

// Waiting for an inspection: a new buggy (intake) or one back from a family
export const INSPECTION_STATUSES = ['intake', 'te_inspecteren'];

// Statuses the buggy form may set by hand; the others come from the rental and inspection flow
export const MANUAL_STATUSES = ['beschikbaar', 'te_herstellen', 'in_reparatie'];

// Statuses with a rental in progress: the buggy can't be scrapped or edited out of them
export const RENTED_STATUSES = ['gereserveerd', 'uitgeleend'];

// Scrapped buggies stay this long (an admin can still undo), then a daily job deletes them
export const SCRAPPED_RETENTION_DAYS = 14;

// The only status a buggy can be lent out in, and the only one volunteers see
export const LENDABLE_STATUS = 'beschikbaar';

// Seeded into buggy_types; admins manage them afterwards
export const BUGGY_TYPES = ['plooibuggy', 'onderstel', 'draagmand', 'zitje'];

// "Type buggy", the catalogue filter. Seeded into buggy_categories; admins manage them afterwards.
// The Bouw je buggy tool links to these keys (Frontend/src/lib/byb.ts).
export const DEFAULT_CATEGORIES = [
  { key: 'plooibuggy', name: 'Plooibuggy' },
  { key: 'draagmand_onderstel', name: 'Draagmand + onderstel' },
  { key: 'zitje_onderstel', name: 'Zitje + onderstel' },
  { key: 'duo_zitjes', name: 'Duobuggy (2 zitjes)' },
  { key: 'duo_manden', name: 'Duobuggy (2 manden)' },
  { key: 'duo_mand_zitje', name: 'Duobuggy (mand + zitje)' },
  { key: 'duo_tandem', name: 'Duobuggy (tandem / achter elkaar)' },
];

export const BUGGY_COLORS = ['beige', 'blauw', 'bruin', 'grijs', 'groen', 'oranje', 'multi'];

export const SEAT_TYPES = ['tegen_rijrichting', 'met_rijrichting', 'omkeerbaar'];

// Seeded into the brands table; admins can add/rename/remove afterwards
export const DEFAULT_BRANDS = [
  'ABC Design', 'Bébé Confort', 'Bugaboo', 'Dreambee', 'Chic 4 Baby', 'Chicco', 'Cybex',
  'Ergobaby', 'Graco', 'Joolz', 'Little Dutch', 'Maxi-Cosi', 'Maclaren', 'Mountain Buggy',
  'Mutsy', 'Pericles', 'Quinny', 'Thule', 'Topmark',
];

// Old seed spelling -> official name (migrations 12/24-brand-names)
export const BRAND_RENAMES = [
  ['Bébéconfort', 'Bébé Confort'], ['Chic4baby', 'Chic 4 Baby'], ['Maxi Cosi', 'Maxi-Cosi'],
  ['McClaren', 'Maclaren'], ['Mountain buggy', 'Mountain Buggy'],
];

// Always 3 chars; others get derived ones
export const BRAND_SHORTS = {
  'ABC Design': 'ABC', 'Bébé Confort': 'BBC', Bugaboo: 'BUG', Dreambee: 'DRB', 'Chic 4 Baby': 'C4B',
  Chicco: 'CHI', Cybex: 'CYB', Ergobaby: 'ERG', Graco: 'GRA', Joolz: 'JOO', 'Little Dutch': 'LDU',
  'Maxi-Cosi': 'MCO', Maclaren: 'MCL', 'Mountain Buggy': 'MBU', Mutsy: 'MUT', Pericles: 'PER',
  Quinny: 'QUI', Thule: 'THU', Topmark: 'TOP',
};

// Default passport checklists per type (case-insensitive name). Other types get the
// plooibuggy parts with their own name as subtitle. Admins edit them afterwards.
export const DEFAULT_CHECKLISTS = {
  plooibuggy: {
    subtitle: 'ééndelige buggy',
    parts: [
      'Frame',
      'Handvaten',
      'Plooimechanisme & vergrendeling',
      'Voorwielen',
      'Achterwielen',
      'Rem',
      'Zitdoek',
      'Gordel & gesp',
      'Kap',
      'Mand',
    ],
  },
  onderstel: {
    subtitle: 'Onderstel',
    parts: [
      'Frame',
      'Duwstang',
      'Plooimechanisme & vergrendeling',
      'Voorwielen',
      'Achterwielen',
      'Rem',
      'Boodschappenmand',
      'Adapters zitje/ ligmand',
      'Adapters autostoel groep 0',
    ],
  },
  draagmand: {
    subtitle: 'Ligmand',
    parts: [
      'Kuip / bak',
      'Matras',
      'Binnenbekleding',
      'Kap',
      'Schort / afdekhoes',
      'Draaggreep',
      'Klikbevestiging',
    ],
  },
  zitje: {
    subtitle: 'Zitje',
    parts: [
      'Zitframe',
      'Bekleding',
      'Gordel & Gesp',
      'Beugel (bumperbar)',
      'Kap',
      'Voetensteun',
      'Rugverstelling',
      'Klikbevestiging',
    ],
  },
};

export const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Default checklist for a type name. */
export function defaultChecklist(name) {
  return DEFAULT_CHECKLISTS[name.trim().toLowerCase()]
    ?? { subtitle: capitalize(name.trim()), parts: DEFAULT_CHECKLISTS.plooibuggy.parts };
}
