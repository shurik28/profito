import { useCallback, useSyncExternalStore } from "react";

/** What is shown instead of an amount while balances are hidden. */
export const HIDDEN_AMOUNT = "••••••";

// Hidden on every fresh entry into the app; the choice lasts until the page is reloaded.
let hidden = true;
const listeners = new Set<() => void>();

function set(next: boolean) {
  if (hidden === next) return;
  hidden = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Privacy toggle for every money amount in the app. */
export function useHideBalances() {
  // The server snapshot is also `true`, so the first render always matches during hydration.
  const isHidden = useSyncExternalStore(
    subscribe,
    () => hidden,
    () => true,
  );
  const toggle = useCallback(() => set(!hidden), []);
  const setHidden = useCallback((v: boolean) => set(v), []);
  return { hidden: isHidden, toggle, setHidden };
}
