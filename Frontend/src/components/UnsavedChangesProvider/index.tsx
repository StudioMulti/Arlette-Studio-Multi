import { useCallback, useState, type ReactNode } from "react";
import { UnsavedReportContext, useLeaveGuard, withKey } from "@/hooks/useUnsavedChanges";

/**
 * One leave guard for a page made of separately saved blocks (Overzicht website): each block reports its own
 * unsaved edits with useReportUnsaved; `dirty` adds the page's own form.
 */
export default function UnsavedChangesProvider({ dirty = false, children }: { dirty?: boolean; children: ReactNode }) {
  const [dirtyKeys, setDirtyKeys] = useState<ReadonlySet<string>>(() => new Set());
  const report = useCallback((key: string, value: boolean) => setDirtyKeys((prev) => withKey(prev, key, value)), []);
  const { dialog } = useLeaveGuard(dirty || dirtyKeys.size > 0);

  return (
    <UnsavedReportContext.Provider value={report}>
      {dialog}
      {children}
    </UnsavedReportContext.Provider>
  );
}
