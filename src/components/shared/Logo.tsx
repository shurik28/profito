import { cn } from "@/shared/lib/utils";
import logoAsset from "@/assets/profito-logo.svg.asset.json";

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <img
        src="/profito-logo.svg"
        alt="Profito Investment Intelligence"
        className="size-7 shrink-0 object-contain dark:brightness-0 dark:invert"
        aria-hidden="true"
      />
      {!compact && <span className="font-semibold tracking-tight text-base">Profito</span>}
    </div>
  );
}
