import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, Settings, User, Moon, Sun, Globe, Check } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/shared/supabase/client";
import { useProfile } from "@/hooks/use-profile";
import { useTheme } from "@/hooks/use-theme";
import { useTranslation, type Locale } from "@/shared/i18n";
import { updateProfile } from "@/features/settings/services/profile";

export function UserMenu() {
  const { data: profile } = useProfile();
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();
  const { t, locale, setLocale } = useTranslation();

  const initial = (profile?.full_name ?? "U").trim().charAt(0).toUpperCase();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/login" });
  };

  const changeLocale = (l: Locale) => {
    setLocale(l);
    updateProfile({ locale: l }).catch(() => null);
  };

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon"
        onClick={toggle}
        aria-label={t("menu.toggleTheme")}
        className="size-8"
      >
        {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-2 rounded-full p-1 pr-2 hover:bg-muted/60 focus:outline-none">
            <Avatar className="size-7">
              <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                {initial}
              </AvatarFallback>
            </Avatar>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="font-normal">
            <div className="text-sm font-medium">{profile?.full_name ?? t("menu.investor")}</div>
            <div className="text-xs text-muted-foreground">{profile?.currency ?? "USD"}</div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link to="/settings">
              <User className="mr-2 size-4" /> {t("menu.profile")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link to="/settings">
              <Settings className="mr-2 size-4" /> {t("menu.settings")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <Globe className="mr-2 size-4" /> {t("nav.language")}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem onClick={() => changeLocale("en")}>
                <span className="flex-1">English</span>
                {locale === "en" && <Check className="ml-2 size-4" />}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => changeLocale("uk")}>
                <span className="flex-1">Українська</span>
                {locale === "uk" && <Check className="ml-2 size-4" />}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => changeLocale("is")}>
                <span className="flex-1">Íslenska</span>
                {locale === "is" && <Check className="ml-2 size-4" />}
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleSignOut}>
            <LogOut className="mr-2 size-4" /> {t("menu.signOut")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
