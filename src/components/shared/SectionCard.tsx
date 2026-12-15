import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("surface-card rounded-card", className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-4 px-5 pt-5 pb-3">
          <div>
            {title && <h2 className="font-semibold tracking-tight text-base">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}
