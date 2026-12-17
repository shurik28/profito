import { Eye, EyeOff } from "lucide-react";
import { useHideBalances } from "@/hooks/use-hide-balances";
import { useTranslation } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";

/** Eye button that shows or hides every amount in the app. */
export function BalanceToggle({ className }: { className?: string }) {
  const { hidden, toggle } = useHideBalances();
  const { t } = useTranslation();
  const label = hidden ? t("balances.show") : t("balances.hide");
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      aria-pressed={!hidden}
      title={label}
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-full opacity-80 outline-none transition hover:bg-white/15 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </button>
  );
}
