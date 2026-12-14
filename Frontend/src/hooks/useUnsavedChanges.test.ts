import { describe, expect, it } from "vitest";
import { withKey } from "./useUnsavedChanges";

describe("unsaved changes: dirty block keys", () => {
  it("adds and removes a block, same set when nothing changes", () => {
    const empty: ReadonlySet<string> = new Set();
    const one = withKey(empty, "a", true);
    expect([...one]).toEqual(["a"]);
    expect(withKey(one, "a", true)).toBe(one);
    expect(withKey(empty, "a", false)).toBe(empty);
    expect([...withKey(withKey(one, "b", true), "a", false)]).toEqual(["b"]);
  });
});
