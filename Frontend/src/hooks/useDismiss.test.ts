import { beforeAll, describe, expect, it } from "vitest";
import { outside } from "./useDismiss";

// Node test environment: stand-ins for the DOM bits outside() uses
class FakeElement {
  readonly kids: object[];
  constructor(kids: object[] = []) {
    this.kids = kids;
  }
  contains(node: object) {
    return node === this || this.kids.includes(node);
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, right: 100, bottom: 30 };
  }
}
class FakeDialog extends FakeElement {}

beforeAll(() => {
  (globalThis as Record<string, unknown>).HTMLDialogElement = FakeDialog;
});

const at = (target: object, clientX: number, clientY: number) => ({ target, clientX, clientY }) as unknown as PointerEvent;

describe("outside", () => {
  it("a popover hanging below its wrapper's box is still inside", () => {
    const arrow = {};
    const wrapper = new FakeElement([arrow]) as unknown as Element;
    expect(outside(wrapper, at(arrow, 50, 200))).toBe(false);
    expect(outside(wrapper, at({}, 50, 10))).toBe(true);
  });

  it("a dialog's backdrop counts as outside", () => {
    const dialog = new FakeDialog() as unknown as Element;
    expect(outside(dialog, at(dialog, 50, 10))).toBe(false);
    expect(outside(dialog, at(dialog, 50, 200))).toBe(true);
  });
});
