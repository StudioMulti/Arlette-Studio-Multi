import { describe, expect, it } from "vitest";
import { ApiError, NetworkError } from "@/api/client";
import { GENERIC_ERROR, OFFLINE_ERROR, errorFields, errorKind, errorMessage } from "./errors";

describe("errorMessage", () => {
  it("passes through the backend's user-facing contract message", () => {
    expect(errorMessage(new ApiError(400, "VALIDATION_ERROR", "Ongeldig"))).toBe("Ongeldig");
    expect(errorMessage(new ApiError(409, "CONFLICT", "Al gereserveerd"))).toBe("Al gereserveerd");
    expect(errorMessage(new ApiError(429, "TOO_MANY_REQUESTS", "Te veel pogingen"))).toBe("Te veel pogingen");
    expect(errorMessage(new ApiError(404, "NOT_FOUND", "Buggy niet gevonden"))).toBe("Buggy niet gevonden");
  });

  it("never shows server error text", () => {
    expect(errorMessage(new ApiError(500, "INTERNAL", "SQLITE_ERROR: no such table users"))).toBe(GENERIC_ERROR);
    // unknown code from a proxy or a 5xx without the contract shape
    expect(errorMessage(new ApiError(502, "INTERNAL", "Bad Gateway nginx/1.25"))).toBe(GENERIC_ERROR);
  });

  it("never shows browser / runtime error text", () => {
    expect(errorMessage(new TypeError("Cannot read properties of undefined (reading 'id')"))).toBe(GENERIC_ERROR);
    expect(errorMessage(new Error("Failed to fetch"))).toBe(GENERIC_ERROR);
    expect(errorMessage("boom")).toBe(GENERIC_ERROR);
  });

  it("explains a missing connection", () => {
    expect(errorMessage(new NetworkError())).toBe(OFFLINE_ERROR);
  });

  it("uses the caller's fallback for hidden errors", () => {
    expect(errorMessage(new Error("x"), "Inloggen mislukt.")).toBe("Inloggen mislukt.");
  });
});

describe("errorKind", () => {
  it("maps errors to the full-page error variant", () => {
    expect(errorKind(new NetworkError())).toBe("offline");
    expect(errorKind(new ApiError(404, "NOT_FOUND", "x"))).toBe("notFound");
    expect(errorKind(new ApiError(403, "FORBIDDEN", "x"))).toBe("forbidden");
    expect(errorKind(new ApiError(500, "INTERNAL", "x"))).toBe("crash");
    expect(errorKind(new TypeError("x"))).toBe("crash");
  });
});

describe("errorFields", () => {
  it("returns the contract fields map from an ApiError", () => {
    const err = new ApiError(400, "VALIDATION_ERROR", "Ongeldig", {
      email: "Ongeldig e-mailadres",
    });
    expect(errorFields(err)).toEqual({ email: "Ongeldig e-mailadres" });
  });

  it("returns null without fields or for other errors", () => {
    expect(errorFields(new ApiError(401, "UNAUTHENTICATED", "Nee"))).toBeNull();
    expect(errorFields(new Error("boom"))).toBeNull();
    expect(errorFields(undefined)).toBeNull();
  });
});
