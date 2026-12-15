// Single wrapper for every API call. Pages never call fetch directly.
// Contract (Frontend/TASKS.md): JSON in/out, httpOnly `sid` cookie, errors shaped
// { error: { code, message, fields? } }.

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "TOO_MANY_REQUESTS"
  | "INTERNAL";

export class ApiError extends Error {
  status: number;
  code: ApiErrorCode;
  fields?: Record<string, string>;

  constructor(status: number, code: ApiErrorCode, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

/** The request never got an answer: offline, server down, CORS, DNS… */
export class NetworkError extends Error {
  constructor() {
    super("Geen verbinding met de server.");
    this.name = "NetworkError";
  }
}

/** VITE_API_URL as typed by a person -> clean origin: no trailing slash or /api. */
export function normalizeApiUrl(url: string | undefined): string {
  return (url ?? "").trim().replace(/\/+$/, "").replace(/\/api$/, "").replace(/\/+$/, "");
}

// Dev requests stay same-origin: vite.config.ts proxies /api to VITE_API_URL.
// Builds call VITE_API_URL directly; empty means "same origin as this site".
const API_BASE = import.meta.env.DEV ? "" : normalizeApiUrl(import.meta.env.VITE_API_URL);

/** Absolute-path backend URL ("/api/…") -> URL on the configured backend. */
export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

/** Image URL from the backend; full URLs (e.g. a CDN) are left alone. */
export function assetUrl(src: string): string {
  return src.startsWith("/api/") ? apiUrl(src) : src;
}

export interface ApiOptions extends RequestInit {
  /** JSON-serializable request body. Sets Content-Type; mutually exclusive with `body`. */
  json?: unknown;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { json, headers, ...rest } = options;

  const init: RequestInit = {
    credentials: "include",
    ...rest,
    headers: {
      ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
  };
  if (json !== undefined) init.body = JSON.stringify(json);

  let res: Response;
  try {
    res = await fetch(apiUrl(path), init);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new NetworkError();
  }

  if (res.status === 204) return undefined as T;

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    data = undefined;
  }

  if (!res.ok) {
    const contract = (
      data as { error?: { code?: string; message?: string; fields?: Record<string, string> } } | undefined
    )?.error;
    throw new ApiError(
      res.status,
      (contract?.code as ApiErrorCode) ?? "INTERNAL",
      contract?.message ?? "Er ging iets mis. Probeer het opnieuw.",
      contract?.fields,
    );
  }

  return data as T;
}
