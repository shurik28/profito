import { useEffect, useState, type ReactNode } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";
import { CurrencySwitcher } from "./CurrencySwitcher";
import { NotificationsMenu } from "./NotificationsMenu";
import { SearchPalette } from "./SearchPalette";
import { BalanceToggle } from "./BalanceToggle";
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
  const scrolled = useScrolled();

  return (
    <header
      data-scrolled={scrolled}
      className="app-topbar sticky top-0 z-30 flex items-center gap-3 px-4 pt-4 pb-3 sm:px-6"
    >
      <SidebarTrigger className="surface-card size-11 shrink-0 rounded-xl" />
      <Link to="/dashboard" aria-label="Profito" className="shrink-0 md:hidden">
        <Logo compact />
      </Link>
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
        <BalanceToggle className="surface-card hidden size-11 rounded-xl hover:bg-muted sm:inline-flex" />
        <NotificationsMenu />
        <UserMenu />
      </div>
    </header>
  );
}

/** True once the page (or any scroll area inside it) has moved, so the bar can get its backing. */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = (e: Event) => {
      const el = e.target instanceof HTMLElement ? e.target : null;
      const header = document.querySelector("header.app-topbar");
      // Only scroll areas that contain the bar move it; ignore tables, dialogs and the like.
      if (el && header && !el.contains(header)) return;
      setScrolled((el ? el.scrollTop : window.scrollY) > 4);
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, true);
  }, []);
  return scrolled;
}
