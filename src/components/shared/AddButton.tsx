import { forwardRef } from "react";
import { Plus } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useTranslation } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";

/**
 * The one "Add" button of every page. Same name everywhere, same height as the other top bar
 * controls; what it adds depends on the section it sits in.
 */
export const AddButton = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, ...props }, ref) => {
    const { t } = useTranslation();
    return (
      <Button
        ref={ref}
        className={cn("h-11 rounded-xl px-4 text-[15px] font-semibold", className)}
        {...props}
      >
        <Plus className="size-[18px]" /> {t("assets.add")}
      </Button>
    );
  },
);
AddButton.displayName = "AddButton";
