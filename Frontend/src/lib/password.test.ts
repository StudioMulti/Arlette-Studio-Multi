import { describe, expect, it } from "vitest";
import { newPasswordProblem } from "./password";

describe("newPasswordProblem", () => {
  it("accepts a long enough password typed twice", () => {
    expect(newPasswordProblem("geheim123", "geheim123")).toBeNull();
  });

  it("flags a short password on the new-password field", () => {
    expect(newPasswordProblem("kort", "kort")?.field).toBe("newPassword");
  });

  it("counts bytes, not characters, for the upper limit", () => {
    expect(newPasswordProblem("a".repeat(72), "a".repeat(72))).toBeNull();
    // 37 × "é" is 37 characters but 74 bytes
    expect(newPasswordProblem("é".repeat(37), "é".repeat(37))?.field).toBe("newPassword");
  });

  it("flags a mismatch on the repeat field", () => {
    expect(newPasswordProblem("geheim123", "geheim124")).toEqual({
      field: "repeatPassword",
      message: "De wachtwoorden komen niet overeen.",
    });
  });
});
