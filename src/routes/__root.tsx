import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect } from "react";

import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/shared/supabase/client";
import { useTranslation } from "@/shared/i18n";
import { registerServiceWorker } from "@/shared/pwa/register";
import appCss from "../styles.css?url";
import faviconAsset from "@/assets/favicon.ico.asset.json";
import logoAsset from "@/assets/profito-logo.svg.asset.json";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-semibold tracking-tight text-foreground">404</h1>
        <p className="mt-3 text-sm text-muted-foreground">This page doesn't exist or has moved.</p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">Try again or head home.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Try again
          </button>
          <a href="/" className="rounded-md border px-4 py-2 text-sm font-medium">
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

const themeBootScript = `(() => {
  try {
    const t = localStorage.getItem('profito.theme');
    const d = t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (d) document.documentElement.classList.add('dark');
  } catch {}
})();`;

// A signed-in visitor on "/" is redirected to the app; mark the page early so the landing page
// is never painted for them (the real session check still runs in the route).
const sessionHintScript = `(() => {
  try {
    if (location.pathname !== '/') return;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && /^sb-.+-auth-token$/.test(k)) { document.documentElement.setAttribute('data-session', '1'); break; }
    }
  } catch {}
})();`;

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "robots", content: "noindex, nofollow, noarchive" },
      { name: "theme-color", content: "#EEF4F1" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Profito" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "format-detection", content: "telephone=no" },
      { title: "Profito — Real estate investment intelligence" },
      {
        name: "description",
        content:
          "Profito helps property investors track portfolio value, cash flow, ROI and expenses across every property — calm, premium investment intelligence for everyday owners.",
      },
      { property: "og:site_name", content: "Profito" },
      { property: "og:title", content: "Profito — Real estate investment intelligence" },
      {
        property: "og:description",
        content:
          "Track portfolio value, cash flow, ROI and expenses across every property with Profito's premium investment intelligence.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Profito — Real estate investment intelligence" },
      {
        name: "twitter:description",
        content:
          "Track portfolio value, cash flow, ROI and expenses across every property with Profito.",
      },
      {
        property: "og:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/dde2e4f9-6da8-42b3-be44-d0eca7dc9aee/id-preview-ffcf04a1--b759d128-8b12-4cb4-a746-ed7e9575edee.lovable.app-1779724463496.png",
      },
      {
        name: "twitter:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/dde2e4f9-6da8-42b3-be44-d0eca7dc9aee/id-preview-ffcf04a1--b759d128-8b12-4cb4-a746-ed7e9575edee.lovable.app-1779724463496.png",
      },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap",
      },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/x-icon", href: faviconAsset.url },
      { rel: "shortcut icon", type: "image/x-icon", href: faviconAsset.url },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
    scripts: [
      { children: themeBootScript },
      { children: sessionHintScript },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Profito",
          url: "https://profito.lovable.app",
          logo: "https://profito.lovable.app" + logoAsset.url,
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Profito",
          url: "https://profito.lovable.app",
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  const { locale } = useTranslation();
  // The language and the dark class are set on the client before hydration, so
  // the server markup legitimately differs for these two attributes.
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    registerServiceWorker();
  }, []);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      router.invalidate();
      queryClient.invalidateQueries();
    });
    return () => subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  );
}
