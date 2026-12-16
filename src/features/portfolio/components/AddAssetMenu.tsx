import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PropertyFormDialog } from "@/features/properties/components/PropertyFormDialog";
import { useTranslation } from "@/shared/i18n";
import { ASSET_CATEGORIES } from "../categories";

/** One "Add" entry point for the whole portfolio: pick what you are adding. */
export function AddAssetMenu() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [propertyOpen, setPropertyOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm">
            <Plus className="size-4" /> {t("dash.add")}
            <ChevronDown className="size-3.5 opacity-70" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 rounded-xl">
          <DropdownMenuLabel>{t("dash.addWhat")}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {ASSET_CATEGORIES.map((c) => (
            <DropdownMenuItem
              key={c.id}
              className="gap-2.5"
              onSelect={() => {
                if (c.id === "real_estate") setPropertyOpen(true);
                else
                  void navigate({
                    to: "/assets/$category",
                    params: { category: c.id },
                    search: { add: 1 },
                  });
              }}
            >
              <c.icon className="size-4" style={{ color: c.color }} strokeWidth={1.7} />
              {t(c.labelKey)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <PropertyFormDialog open={propertyOpen} onOpenChange={setPropertyOpen} />
    </>
  );
}
