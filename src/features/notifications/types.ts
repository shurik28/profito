/** One item in the global notification bell. Sections add their own through a provider hook. */
export type AppNotification = {
  /** Stable id: "read" and "later" are remembered per id. */
  id: string;
  /** Short line shown in the list. */
  title: string;
  /** Full text shown in the popup. */
  body: string;
  /** Where the main button of the popup leads. */
  href: string;
  /** Label of that button. */
  actionLabel: string;
};
