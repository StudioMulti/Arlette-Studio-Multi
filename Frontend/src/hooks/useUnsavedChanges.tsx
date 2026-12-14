import { createContext, useCallback, useContext, useEffect, useId, useRef, type ReactElement } from "react";
import { useBlocker } from "react-router-dom";
import ConfirmDialog from "@/components/ConfirmDialog";
import { DISCARD } from "./useConfirm";

/**
 * Warns before leaving the page while `dirty`: navigating inside the app (links, Terug, browser back) asks with our
 * dialog; reloading or closing the tab gets the browser's own warning (browsers allow no custom text there).
 * Render `dialog`. Call `leave()` right before navigating away on purpose (e.g. after saving, while state still
 * says dirty): that one navigation is let through.
 */
export function useLeaveGuard(dirty: boolean): { dialog: ReactElement | null; leave: () => void } {
  const skipNext = useRef(false);

  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    const skip = skipNext.current;
    skipNext.current = false;
    // Only leaving the page counts: a changed ?query or #hash stays on it
    return dirty && !skip && currentLocation.pathname !== nextLocation.pathname;
  });

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent): void => {
      e.preventDefault();
      e.returnValue = ""; // older browsers need it set
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const dialog =
    blocker.state === "blocked" ? (
      <ConfirmDialog {...DISCARD} onConfirm={() => blocker.proceed()} onCancel={() => blocker.reset()} />
    ) : null;

  const leave = useCallback(() => {
    skipNext.current = true;
  }, []);

  return { dialog, leave };
}

/** `keys` with `key` in or out; the same set when nothing changes (no re-render). */
export function withKey(keys: ReadonlySet<string>, key: string, dirty: boolean): ReadonlySet<string> {
  if (keys.has(key) === dirty) return keys;
  const next = new Set(keys);
  if (dirty) next.add(key);
  else next.delete(key);
  return next;
}

/** Set by UnsavedChangesProvider (components/UnsavedChangesProvider): where blocks report their unsaved edits. */
export const UnsavedReportContext = createContext<((key: string, dirty: boolean) => void) | null>(null);

/** A block inside UnsavedChangesProvider says whether it holds unsaved edits. No-op outside one. */
export function useReportUnsaved(dirty: boolean): void {
  const report = useContext(UnsavedReportContext);
  const key = useId();
  useEffect(() => {
    report?.(key, dirty);
  }, [report, key, dirty]);
  // Gone from the page = nothing left to lose
  useEffect(() => () => report?.(key, false), [report, key]);
}
