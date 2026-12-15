/** Rules for a new password (staff accounts). Returns the Dutch error message, or undefined when valid. */
export function checkPassword(v) {
  if (typeof v !== 'string' || v.trim().length < 8) return 'Wachtwoord moet minstens 8 tekens zijn';
  // bcrypt ignores everything past 72 bytes
  if (Buffer.byteLength(v) > 72) return 'Wachtwoord is te lang';
}
