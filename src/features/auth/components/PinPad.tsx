import { useCallback, useEffect, useRef, useState } from "react";
import { Delete } from "lucide-react";

import { cn } from "@/shared/lib/utils";
import { PIN_LENGTH } from "@/features/auth/services/pin-lock";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"] as const;

/** Four dots and a large number pad. Calls onComplete once all digits are entered. */
export function PinPad({
  onComplete,
  disabled,
  error,
  resetKey,
}: {
  onComplete: (pin: string) => void;
  disabled?: boolean;
  error?: boolean;
  /** Change this value to clear the entered digits (for example after a wrong PIN). */
  resetKey?: number;
}) {
  const [value, setValue] = useState("");
  // The ref keeps the latest digits so a press never triggers onComplete twice.
  const valueRef = useRef("");

  const update = (next: string) => {
    valueRef.current = next;
    setValue(next);
  };

  useEffect(() => {
    update("");
  }, [resetKey]);

  const press = useCallback(
    (digit: string) => {
      if (disabled || valueRef.current.length >= PIN_LENGTH) return;
      const next = valueRef.current + digit;
      update(next);
      if (next.length === PIN_LENGTH) onComplete(next);
    },
    [disabled, onComplete],
  );

  const back = useCallback(() => {
    if (!disabled) update(valueRef.current.slice(0, -1));
  }, [disabled]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press, back]);

  return (
    <div className="flex flex-col items-center gap-8">
      <div className={cn("flex gap-4", error && "animate-pulse")} aria-hidden>
        {Array.from({ length: PIN_LENGTH }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "size-3.5 rounded-full border transition-colors",
              i < value.length ? "border-primary bg-primary" : "border-muted-foreground/40",
              error && "border-destructive",
            )}
          />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {KEYS.map((k, i) =>
          k === "" ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              disabled={disabled}
              onClick={() => (k === "back" ? back() : press(k))}
              aria-label={k === "back" ? "Delete" : k}
              className="flex size-16 items-center justify-center rounded-full bg-muted/60 text-xl font-medium transition-colors hover:bg-muted active:scale-95 disabled:opacity-50"
            >
              {k === "back" ? <Delete className="size-5" /> : k}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
