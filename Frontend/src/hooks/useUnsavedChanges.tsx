import { createContext, useCallback, useContext, useEffect, useId, useRef, type ReactElement } from "react";
import { useBlocker } from "react-router-dom";
import ConfirmDialog from "@/components/ConfirmDialog";
import { DISCARD } from "./useConfirm";

/**
 * Warns before leaving the page while `dirty`: navigating inside the app (links, Terug, browser back) asks with our
 * dialog; reloading or closing the tab gets the browser's own warning (browsers allow no custom text there).
 * Render `dialog`. Call `leave()` right before navigating away on purpose (e.g. after saving, while state still
 * says dirty): that one navigation is let through.
 * `changes` names what is unsaved, one line each, for the dialog.
 */
export function useLeaveGuard(dirty: boolean, changes: string[] = []): { dialog: ReactElement | null; leave: () => void } {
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
      <ConfirmDialog {...DISCARD} text={unsavedText(changes)} onConfirm={() => blocker.proceed()} onCancel={() => blocker.reset()} />
    ) : null;

  const leave = useCallback(() => {
    skipNext.current = true;
  }, []);

  return { dialog, leave };
}

/** The dialog's text, with what is unsaved when that is known. */
export function unsavedText(changes: string[]): string {
  return changes.length ? `Dit is nog niet opgeslagen:\n\n${changes.join("\n")}` : DISCARD.text;
}

/** `blocks` with the block's unsaved label set, or gone when null; the same map when nothing changes (no re-render). */
export function withLabel(blocks: ReadonlyMap<string, string>, key: string, label: string | null): ReadonlyMap<string, string> {
  if ((blocks.get(key) ?? null) === label) return blocks;
  const next = new Map(blocks);
  if (label === null) next.delete(key);
  else next.set(key, label);
  return next;
}

/** Set by UnsavedChangesProvider (components/UnsavedChangesProvider): where blocks report their unsaved edits. */
export const UnsavedReportContext = createContext<((key: string, label: string | null) => void) | null>(null);

/** A block inside UnsavedChangesProvider says whether it holds unsaved edits; `name` is shown in the popup. No-op outside one. */
export function useReportUnsaved(dirty: boolean, name: string): void {
  const report = useContext(UnsavedReportContext);
  const key = useId();
  useEffect(() => {
    report?.(key, dirty ? name : null);
  }, [report, key, dirty, name]);
  // Gone from the page = nothing left to lose
  useEffect(() => () => report?.(key, null), [report, key]);
}
