import { useCallback, useEffect, useMemo, useState } from "react";

/**
 * Keeps a user-chosen order of ids in localStorage (per device).
 * Unknown stored ids are dropped and new ids are appended, so the list
 * stays correct when items are added or removed.
 */
export function useStoredOrder(storageKey: string, ids: string[]) {
  const [stored, setStored] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) setStored(parsed.filter((v) => typeof v === "string"));
    } catch {
      setStored([]);
    }
  }, [storageKey]);

  const idsKey = ids.join("|");
  const ordered = useMemo(() => {
    const known = new Set(ids);
    const kept = stored.filter((id) => known.has(id));
    const keptSet = new Set(kept);
    return [...kept, ...ids.filter((id) => !keptSet.has(id))];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored, idsKey]);

  const setOrder = useCallback(
    (next: string[]) => {
      setStored(next);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Storage can be unavailable (private mode); the order then lasts for the session.
      }
    },
    [storageKey],
  );

  return { ordered, setOrder };
}
