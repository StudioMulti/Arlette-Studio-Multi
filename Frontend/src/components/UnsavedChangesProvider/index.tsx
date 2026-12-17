import { useCallback, useState, type ReactNode } from "react";
import { UnsavedReportContext, useLeaveGuard, withLabel } from "@/hooks/useUnsavedChanges";

/**
 * One leave guard for a page made of separately saved blocks (Overzicht website): each block reports its own
 * unsaved edits with useReportUnsaved; `changes` adds those of the page's own form. The popup lists them all.
 */
export default function UnsavedChangesProvider({ changes = [], children }: { changes?: string[]; children: ReactNode }) {
  const [blocks, setBlocks] = useState<ReadonlyMap<string, string>>(() => new Map());
  const report = useCallback((key: string, label: string | null) => setBlocks((prev) => withLabel(prev, key, label)), []);
  const all = [...changes, ...blocks.values()];
  const { dialog } = useLeaveGuard(all.length > 0, all);

  return (
    <UnsavedReportContext.Provider value={report}>
      {dialog}
      {children}
    </UnsavedReportContext.Provider>
  );
}
