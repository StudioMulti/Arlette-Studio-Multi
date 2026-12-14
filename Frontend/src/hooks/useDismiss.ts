import { useEffect, useRef, type RefObject } from "react";

// Open popups, innermost last: only that one reacts
const stack: object[] = [];

/**
 * True when the pointer is outside el. A modal <dialog>'s backdrop is part of the element, so for a dialog a
 * pointer outside its box counts too. Not for other elements: a popover may hang outside its wrapper's box.
 */
export function outside(el: Element, e: Pick<PointerEvent, "target" | "clientX" | "clientY">): boolean {
  if (!el.contains(e.target as Node)) return true;
  if (!(el instanceof HTMLDialogElement)) return false;
  const r = el.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}

/** Calls onDismiss on Escape or a click outside ref, while active. */
export function useDismiss(ref: RefObject<Element | null>, onDismiss: () => void, active = true): void {
  // Latest callback without re-subscribing
  const callback = useRef(onDismiss);
  useEffect(() => {
    callback.current = onDismiss;
  });

  useEffect(() => {
    if (!active) return;
    const token = {};
    stack.push(token);
    const top = () => stack[stack.length - 1] === token;

    const onPointerDown = (e: PointerEvent) => {
      if (top() && ref.current && outside(ref.current, e)) callback.current();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !top()) return;
      // Stops a <dialog> from closing itself
      e.preventDefault();
      callback.current();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      stack.splice(stack.indexOf(token), 1);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [active, ref]);
}
