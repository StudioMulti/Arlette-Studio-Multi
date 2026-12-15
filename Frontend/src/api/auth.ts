import { api } from "./client";
import type { ChangeEmailInput, ChangePasswordInput, LoginBody, Me, MeInput } from "./types";

export function login(body: LoginBody): Promise<Me> {
  return api<Me>("/api/login", { method: "POST", json: body });
}

export function logout(): Promise<void> {
  return api<void>("/api/logout", { method: "POST" });
}

export function getMe(options: { signal?: AbortSignal } = {}): Promise<Me> {
  return api<Me>("/api/me", options);
}

/** Own first and last name; any role. */
export function updateMe(input: MeInput): Promise<Me> {
  return api<Me>("/api/me", { method: "PUT", json: input });
}

/** Own photo (jpg/png/webp, max 5 MB); errors in fields.image. */
export function uploadMyPhoto(file: File): Promise<Me> {
  const form = new FormData();
  form.append("image", file);
  return api<Me>("/api/me/photo", { method: "POST", body: form });
}

export function removeMyPhoto(): Promise<Me> {
  return api<Me>("/api/me/photo", { method: "DELETE" });
}

/** Admin/technieker only. */
export function changeMyEmail(input: ChangeEmailInput): Promise<Me> {
  return api<Me>("/api/me/email", { method: "PUT", json: input });
}

/** Admin/technieker only. Logs out every other session; this one stays. */
export function changeMyPassword(input: ChangePasswordInput): Promise<Me> {
  return api<Me>("/api/me/password", { method: "PUT", json: input });
}
