import { useCallback, useEffect, useMemo, useState } from "react";
import { useGoalReminders } from "@/features/planning/hooks/use-goal-reminders";
import type { AppNotification } from "../types";

const KEY = "profito.notifications.later";
const EVENT = "profito:notifications";
const today = () => new Date().toISOString().slice(0, 10);

function readLater(): Record<string, string> {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

/**
 * All notifications of the app in one list. Add a section by calling its provider hook here.
 * "Later" hides an item until tomorrow on this device.
 */
export function useNotifications() {
  const goalReminders = useGoalReminders();
  const [later, setLater] = useState<Record<string, string>>({});

  useEffect(() => {
    const sync = () => setLater(readLater());
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);

  const items: AppNotification[] = useMemo(
    () => [...goalReminders].filter((n) => later[n.id] !== today()),
    [goalReminders, later],
  );

  const snooze = useCallback((id: string) => {
    window.localStorage.setItem(KEY, JSON.stringify({ ...readLater(), [id]: today() }));
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { items, snooze };
}
