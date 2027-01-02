import type { Reminder } from "@/shared/contracts";

/** One item in the global notification bell. */
export type AppNotification = {
  /** The reminder this item comes from. */
  id: string;
  reminder: Reminder;
  /** Short line shown in the list. */
  title: string;
  /** Full text shown in the popup. */
  body: string;
  /** Where the main button of the popup leads (null = no such button). */
  href: string | null;
  /** Label of that button. */
  actionLabel: string;
};
