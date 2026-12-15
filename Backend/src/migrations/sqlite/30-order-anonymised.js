// When a family's contact details were erased on request (GDPR art. 17); null = not erased.
// The order and its rentals stay, with neutral values in contact_name, email and phone.
export function up(db) {
  db.exec('ALTER TABLE orders ADD COLUMN anonymised_at TEXT');
}
