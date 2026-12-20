import { useCallback, useEffect, useState, type ReactNode } from "react";

import { PinLockScreen } from "@/features/auth/components/PinLockScreen";
import { hasPin } from "@/features/auth/services/pin-lock";

// The app locks again after it has been in the background for this long.
const RELOCK_AFTER_MS = 60_000;

/** Shows the PIN screen instead of the app while it is locked. No PIN set = no lock. */
export function AppLockGate({ userId, children }: { userId: string; children: ReactNode }) {
  const [locked, setLocked] = useState(() => hasPin(userId));

  const unlock = useCallback(() => setLocked(false), []);

  useEffect(() => {
    let hiddenAt: number | null = null;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
      } else if (hiddenAt !== null) {
        if (Date.now() - hiddenAt > RELOCK_AFTER_MS && hasPin(userId)) setLocked(true);
        hiddenAt = null;
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [userId]);

  if (locked) return <PinLockScreen userId={userId} onUnlock={unlock} />;
  return <>{children}</>;
}
