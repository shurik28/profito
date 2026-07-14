import { formatMoney, formatSignedMoney } from "@/shared/lib/format";
import { useCurrency } from "@/hooks/use-profile";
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
  const currency = useCurrency();
  const { bcp47 } = useTranslation();
  const text = signed
    ? formatSignedMoney(value, currency, bcp47)
    : formatMoney(value, currency, bcp47);
  return (
    <span
      className={cn(
        "tabular-nums",
        signed && value < 0 && "text-destructive",
        signed && value > 0 && "text-success",
        muted && "text-muted-foreground",
        className,
      )}
    >
      {text}
    </span>
  );
}
