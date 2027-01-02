import { useCallback, useEffect, useMemo, useState } from "react";
import { useGoalReminders } from "@/features/planning/hooks/use-goal-reminders";
import type { AppNotification } from "../types";

const LATER_KEY = "profito.notifications.later";
const READ_KEY = "profito.notifications.read";
const EVENT = "profito:notifications";
const today = () => new Date().toISOString().slice(0, 10);

function readJson<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "") as T;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown) {
  window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(EVENT));
}

/**
 * All notifications of the app in one list. Add a section by calling its provider hook here.
 * "Read" removes an item for good (a new month or a new event has a new id);
 * "later" hides it until tomorrow. Both are remembered on this device.
 */
export function useNotifications() {
  const goalReminders = useGoalReminders();
  const [later, setLater] = useState<Record<string, string>>({});
  const [read, setRead] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => {
      setLater(readJson<Record<string, string>>(LATER_KEY, {}));
      setRead(readJson<string[]>(READ_KEY, []));
    };
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);

  const items: AppNotification[] = useMemo(
    () => goalReminders.filter((n) => !read.includes(n.id) && later[n.id] !== today()),
    [goalReminders, later, read],
  );

  const snooze = useCallback((id: string) => {
    save(LATER_KEY, { ...readJson<Record<string, string>>(LATER_KEY, {}), [id]: today() });
  }, []);

  const markRead = useCallback((id: string) => {
    save(READ_KEY, [...readJson<string[]>(READ_KEY, []).slice(-200), id]);
  }, []);

  return { items, snooze, markRead };
}
