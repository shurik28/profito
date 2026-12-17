import { formatMoney, formatSignedMoney } from "@/shared/lib/format";
import { useFx } from "@/hooks/use-fx";
import { HIDDEN_AMOUNT, useHideBalances } from "@/hooks/use-hide-balances";
import { useTranslation } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";

export function Money({
  value,
  signed = false,
  className,
  muted = false,
}: {
  value: number;
  signed?: boolean;
  className?: string;
  muted?: boolean;
}) {
  const { currency, convert } = useFx();
  const shown = convert(value);
  const { bcp47 } = useTranslation();
  const { hidden } = useHideBalances();
  const text = hidden
    ? HIDDEN_AMOUNT
    : signed
      ? formatSignedMoney(shown, currency, bcp47)
      : formatMoney(shown, currency, bcp47);
  return (
    <span
      className={cn(
        "tabular-nums",
        !hidden && signed && value < 0 && "text-destructive",
        !hidden && signed && value > 0 && "text-success",
        muted && "text-muted-foreground",
        className,
      )}
    >
      {text}
    </span>
  );
}
