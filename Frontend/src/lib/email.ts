// Same rule as the backend (Backend/src/utils/validate.js)
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Whether the backend accepts this as an email address; spaces around it are ignored. */
export function isEmail(value: string): boolean {
  return EMAIL.test(value.trim());
}
