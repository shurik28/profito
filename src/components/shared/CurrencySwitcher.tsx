import { Check, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DISPLAY_CURRENCIES, useDisplayCurrency } from "@/hooks/use-display-currency";
import { useTranslation } from "@/shared/i18n";

export function CurrencySwitcher() {
  const { currency, setCurrency } = useDisplayCurrency();
  const { t } = useTranslation();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={t("topbar.currency")}
          className="surface-card flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          {currency}
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-32">
        {DISPLAY_CURRENCIES.map((c) => (
          <DropdownMenuItem key={c} onClick={() => setCurrency(c)}>
            <span className="flex-1 font-medium">{c}</span>
            {c === currency && <Check className="size-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
