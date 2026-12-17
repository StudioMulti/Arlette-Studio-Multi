import { ApiError, NetworkError, type ApiErrorCode } from "@/api/client";

export const GENERIC_ERROR = "Er ging iets mis. Probeer het opnieuw.";
export const OFFLINE_ERROR = "Geen verbinding met de server. Controleer je internetverbinding en probeer het opnieuw.";

/** Codes whose message the backend writes for users. INTERNAL never is. */
const USER_FACING: ReadonlySet<ApiErrorCode> = new Set([
  "VALIDATION_ERROR",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "TOO_MANY_REQUESTS",
]);

/**
 * Message that is safe to show a customer. Only backend contract messages
 * (4xx, known code) pass through; anything else (crashes, 5xx, browser
 * errors like "Failed to fetch") becomes a fixed Dutch text.
 */
export function errorMessage(err: unknown, fallback = GENERIC_ERROR): string {
  if (err instanceof NetworkError) return OFFLINE_ERROR;
  if (err instanceof ApiError && err.status < 500 && USER_FACING.has(err.code)) return err.message;
  return fallback;
}

/** Contract `error.fields` map (ApiError only), or null for any other error. */
export function errorFields(err: unknown): Record<string, string> | null {
  return err instanceof Error && "fields" in err && typeof err.fields === "object"
    ? (err.fields as Record<string, string>)
    : null;
}

/** Which full-page error fits: see components/ErrorPage. */
export type ErrorKind = "notFound" | "forbidden" | "offline" | "crash";

export function errorKind(err: unknown): ErrorKind {
  if (err instanceof NetworkError) return "offline";
  if (err instanceof ApiError && err.status === 404) return "notFound";
  if (err instanceof ApiError && err.status === 403) return "forbidden";
  return "crash";
}
