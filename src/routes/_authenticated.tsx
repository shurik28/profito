import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/shared/AppSidebar";
import { MobileTabBar } from "@/components/shared/MobileTabBar";
import { AppLockGate } from "@/features/auth/components/AppLockGate";
import { supabase } from "@/shared/supabase/client";
import { useProfile } from "@/hooks/use-profile";
import { useTranslation, type Locale } from "@/shared/i18n";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      throw redirect({ to: "/login" });
    }
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { data: profile } = useProfile();
  const { locale: currentGlobalLocale, setLocale: setGlobalLocale } = useTranslation();
  const [localeInitialized, setLocaleInitialized] = useState(false);

  useEffect(() => {
    if (profile?.locale && !localeInitialized) {
      setGlobalLocale(profile.locale as Locale);
      setLocaleInitialized(true);
    }
  }, [profile?.locale, localeInitialized, setGlobalLocale]);

  // Re-check session client-side on each focus to handle expired sessions gracefully
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      if (!data.session) {
        window.location.href = "/login";
        return;
      }
      setUserId(data.session.user.id);
      setReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Re-key on the path so each page content gets a soft entrance (the top bar stays still).

  if (!ready || !userId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="size-6 animate-spin rounded-full border-2 border-muted border-t-primary" />
      </div>
    );
  }

  return (
    <AppLockGate userId={userId}>
      <SidebarProvider>
        <div className="app-canvas flex min-h-screen w-full">
          <AppSidebar />
          <SidebarInset className="flex min-w-0 flex-1 flex-col bg-transparent pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-0">
            <div className="page-enter flex min-w-0 flex-1 flex-col">
              <Outlet />
            </div>
          </SidebarInset>
          <MobileTabBar />
        </div>
      </SidebarProvider>
    </AppLockGate>
  );
}
