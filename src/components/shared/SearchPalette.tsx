import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useTranslation } from "@/shared/i18n";
import { NAV_ITEMS } from "./nav-items";

export function SearchPalette() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={t("topbar.search")}
        className="surface-card flex h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:w-64 sm:px-3.5 lg:w-80"
      >
        <Search className="size-[1.15rem] shrink-0" strokeWidth={1.7} />
        <span className="hidden flex-1 text-left sm:block">{t("topbar.searchPlaceholder")}</span>
        <kbd className="hidden h-6 min-w-6 items-center justify-center rounded-md bg-muted px-1.5 text-[11px] font-bold sm:inline-flex">
          ⌘K
        </kbd>
      </button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder={t("topbar.searchPlaceholder")} />
        <CommandList>
          <CommandEmpty>{t("topbar.noResults")}</CommandEmpty>
          <CommandGroup heading={t("topbar.pages")}>
            {NAV_ITEMS.map((item) => (
              <CommandItem
                key={item.url}
                onSelect={() => {
                  setOpen(false);
                  navigate({ to: item.url });
                }}
              >
                <item.icon className="mr-2 size-4" />
                {t(item.key)}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
