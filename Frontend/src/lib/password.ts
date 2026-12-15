/** Backend limits for a new password (bcrypt reads at most 72 bytes). */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX_BYTES = 72;

/**
 * Client-side check before PUT /api/me/password. Returns the field to mark and a
 * Dutch message, or null when the new password may be sent.
 */
export function newPasswordProblem(
  newPassword: string,
  repeat: string,
): { field: "newPassword" | "repeatPassword"; message: string } | null {
  if (newPassword.length < PASSWORD_MIN) {
    return { field: "newPassword", message: `Het nieuwe wachtwoord moet minstens ${PASSWORD_MIN} tekens hebben.` };
  }
  if (new TextEncoder().encode(newPassword).length > PASSWORD_MAX_BYTES) {
    return { field: "newPassword", message: "Het nieuwe wachtwoord is te lang." };
  }
  if (newPassword !== repeat) {
    return { field: "repeatPassword", message: "De wachtwoorden komen niet overeen." };
  }
  return null;
}
