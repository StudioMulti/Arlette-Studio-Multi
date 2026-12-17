import { useState, type ReactElement } from "react";
import ConfirmDialog from "@/components/ConfirmDialog";

interface ConfirmOptions {
  text: string;
  confirmLabel: string;
  title?: string;
}

/** Leaving a dirty form. */
export const DISCARD: ConfirmOptions = {
  text: "Je wijzigingen zijn nog niet opgeslagen.",
  confirmLabel: "Wijzigingen negeren",
};

/** Promise-based ConfirmDialog; render `dialog` somewhere in the component. */
export function useConfirm(): { confirm: (options: ConfirmOptions) => Promise<boolean>; dialog: ReactElement | null } {
  const [pending, setPending] = useState<{ options: ConfirmOptions; resolve: (ok: boolean) => void } | null>(null);

  const confirm = (options: ConfirmOptions): Promise<boolean> =>
    new Promise((resolve) => setPending({ options, resolve }));

  const answer = (ok: boolean): void => {
    pending?.resolve(ok);
    setPending(null);
  };

  const dialog = pending && (
    <ConfirmDialog {...pending.options} onConfirm={() => answer(true)} onCancel={() => answer(false)} />
  );
  return { confirm, dialog };
}
