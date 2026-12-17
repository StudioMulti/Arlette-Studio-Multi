// Defaults for the admin settings ("Overzicht Website") when the database has no value yet.
// Migration 13-settings-defaults writes them in, so the admin page shows what is really stored.
export const SETTING_DEFAULTS = {
  bufferDays: 0,
  maxBufferDays: 16 * 7,  // 16 weeks: how far ahead a rental may start
  maxRentalDays: 365,     // longest rental period
  minimumPrice: 0,       // in cents
  arletteEmail: '',      // gets the order, pickup and return mails; '' = none
  minimumPriceCheckedAt: null, // 'YYYY-MM-DD' an admin last set or confirmed the minimum price; dashboard asks yearly
};

// "Waarom kiezen voor de Buggytheek": the selling points on every product page, editable by admins.
// Stored as setting 'promises'; these are the design texts until an admin saves their own.
export const PROMISE_DEFAULTS = [
  'Een kinderwagen op maat van je gezin',
  'Veilig nagekeken en hersteld na elke huurperiode / Professioneel gereinigd & technisch gecontroleerd in eigen werkplaats',
  'Een kinderwagen op maat van je gezin',
];
export const MAX_PROMISES = 6;
export const MAX_PROMISE_LENGTH = 200;
// Own icon for the promises (setting 'promiseIcon' = { svg, updatedAt }); none = the built-in checkmark.
export const MAX_PROMISE_ICON_BYTES = 50 * 1024;
