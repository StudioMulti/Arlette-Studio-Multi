import { describe, expect, it } from "vitest";
import { isResetToken } from "./resetToken";

describe("isResetToken", () => {
  it("accepts 64 hex characters", () => {
    expect(isResetToken("a".repeat(64))).toBe(true);
    expect(isResetToken("0123456789abcdef".repeat(4))).toBe(true);
    expect(isResetToken("0123456789ABCDEF".repeat(4))).toBe(true);
  });

  it("rejects a missing, empty, short, long or non-hex token", () => {
    expect(isResetToken(null)).toBe(false);
    expect(isResetToken(undefined)).toBe(false);
    expect(isResetToken("")).toBe(false);
    expect(isResetToken("a".repeat(63))).toBe(false);
    expect(isResetToken("a".repeat(65))).toBe(false);
    expect(isResetToken(`${"a".repeat(63)}g`)).toBe(false);
    expect(isResetToken(` ${"a".repeat(64)}`)).toBe(false);
  });
});
