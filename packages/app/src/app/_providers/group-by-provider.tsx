"use client";

import { GroupBy, GroupByContext, isGroupBy } from "@/lib/group-by";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";

/**
 * Provider for the global {@link GroupBy} preference, persisted to `localStorage`.
 *
 * Starts at {@link GroupBy.GroupedRepeat} so the first client render matches the server, then
 * restores the persisted choice on mount; restoring it during render risks a hydration mismatch.
 */
export function GroupByProvider({ children }: { children: React.ReactNode }) {
  const [groupBy, setGroupBy] = usePersistedState<GroupBy>(
    STORAGE_KEYS.groupBy,
    GroupBy.GroupedRepeat,
    { isValid: isGroupBy },
  );

  return <GroupByContext value={{ groupBy, setGroupBy }}>{children}</GroupByContext>;
}
