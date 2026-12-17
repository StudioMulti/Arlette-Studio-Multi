import { describe, expect, it } from "vitest";
import { DISCARD } from "./useConfirm";
import { unsavedText, withLabel } from "./useUnsavedChanges";

describe("unsaved changes: block labels", () => {
  it("adds, renames and removes a block, same map when nothing changes", () => {
    const empty: ReadonlyMap<string, string> = new Map();
    const one = withLabel(empty, "a", "Beloftes");
    expect([...one.values()]).toEqual(["Beloftes"]);
    expect(withLabel(one, "a", "Beloftes")).toBe(one);
    expect(withLabel(empty, "a", null)).toBe(empty);
    expect([...withLabel(one, "a", "Merken").values()]).toEqual(["Merken"]);
    expect([...withLabel(withLabel(one, "b", "Types"), "a", null).values()]).toEqual(["Types"]);
  });

  it("names what is unsaved, or falls back to the general text", () => {
    expect(unsavedText(["Beloftes", "Types"])).toBe("Dit is nog niet opgeslagen:\n\nBeloftes\nTypes");
    expect(unsavedText([])).toBe(DISCARD.text);
  });
});
