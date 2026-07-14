import { Check } from "lucide-react";
import { cn } from "@/shared/lib/utils";

export function ChoiceCard({
  icon: Icon,
  title,
  label,
  description,
  hint,
  selected,
  onClick,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title?: string;
  label?: string;
  description?: string;
  hint?: string;
  selected: boolean;
  onClick: () => void;
}) {
  const displayTitle = title ?? label ?? "";
  const displayDesc = description ?? hint;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group flex w-full items-center gap-3 rounded-xl border bg-card p-4 text-left transition-all hover:border-primary/40 hover:bg-accent/40",
        selected && "border-primary bg-primary/5 ring-2 ring-primary/20",
      )}
    >
      {Icon && (
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors",
            selected
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground group-hover:bg-muted/80",
          )}
        >
          <Icon className="size-5" />
        </span>
      )}
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium truncate">{displayTitle}</span>
        {displayDesc && (
          <span className="block text-xs text-muted-foreground truncate">{displayDesc}</span>
        )}
      </span>
      {selected && <Check className="size-4 text-primary shrink-0" />}
    </button>
  );
}
