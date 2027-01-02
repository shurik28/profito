/** One item in the global notification bell. Sections add their own through a provider hook. */
export type AppNotification = {
  /** Stable id, so "later" can hide exactly this one for today. */
  id: string;
  title: string;
  body: string;
  /** Where tapping it leads. */
  href: string;
};
