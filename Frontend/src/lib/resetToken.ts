/** Token in the reset mail link (/wachtwoord-herstellen?token=…): 32 random bytes as hex. */
const RESET_TOKEN = /^[0-9a-f]{64}$/i;

/** True when the query value looks like a reset token; the backend still decides if it is valid. */
export function isResetToken(token: string | null | undefined): token is string {
  return typeof token === "string" && RESET_TOKEN.test(token);
}
