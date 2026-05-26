import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CompletenessBanner({
  percent,
  onComplete,
}: {
  percent: number;
  onComplete?: () => void;
}) {
  if (percent >= 100) return null;
  const message =
    percent < 40
      ? "Add a few more details to unlock smarter investment insights."
      : percent < 80
        ? "More property details unlock more accurate performance analysis."
        : "Almost there — a few more details will sharpen your insights.";

  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-gradient-to-br from-primary/5 to-primary/0 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-full bg-primary/10 p-2 text-primary">
          <Sparkles className="size-4" />
        </div>
        <div>
          <div className="text-sm font-medium">Property details · {percent}% complete</div>
          <p className="text-xs text-muted-foreground">{message}</p>
        </div>
      </div>
      {onComplete && (
        <Button size="sm" variant="outline" onClick={onComplete} className="shrink-0">
          Complete details
        </Button>
      )}
    </div>
  );
}
