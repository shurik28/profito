import type { ReactNode } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { CurrencySwitcher } from "./CurrencySwitcher";
import { NotificationsMenu } from "./NotificationsMenu";
import { SearchPalette } from "./SearchPalette";
import { UserMenu } from "./UserMenu";

export function TopBar({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="app-topbar sticky top-0 z-30 flex items-center gap-3 px-4 pt-4 pb-3 sm:px-6">
      <SidebarTrigger className="surface-card size-11 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg font-semibold tracking-tight sm:text-xl">{title}</h1>
        {description && (
          <p className="hidden truncate text-xs text-muted-foreground sm:block">{description}</p>
        )}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
      <div className="flex items-center gap-2">
        <SearchPalette />
        <div className="hidden sm:block">
          <CurrencySwitcher />
        </div>
        <NotificationsMenu />
        <UserMenu />
      </div>
    </header>
  );
}
