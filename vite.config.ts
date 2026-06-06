// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
// @cloudflare/vite-plugin builds from this — wrangler.jsonc main alone is insufficient.
export default defineConfig({
  cloudflare: false,
  tanstackStart: {
    server: { entry: "server" },
  },
  vite: {
    server: {
      watch: {
        ignored: [
          "**/routeTree.gen.ts", // Ігнорувати автогенеровані маршрути TanStack
          "**/.cache/**", // Ігнорувати тимчасовий кеш
          "**/dist/**", // Ігнорувати папки фінальної збірки
        ],
      },
      proxy: {
        "/__l5e": {
          target: "https://profito.lovable.app",
          changeOrigin: true,
          secure: false,
        },
      },
    },
    optimizeDeps: {
      // Pre-bundle to avoid mid-session re-optimize + reload cycles that briefly
      // null out React and crash radix providers (TooltipProvider useRef error).
      include: [
        "@radix-ui/react-tooltip",
        "@radix-ui/react-dialog",
        "@radix-ui/react-dropdown-menu",
        "@radix-ui/react-select",
        "@radix-ui/react-switch",
        "@radix-ui/react-tabs",
        "@radix-ui/react-label",
        "@radix-ui/react-separator",
        "@radix-ui/react-slot",
        "@radix-ui/react-avatar",
        "recharts",
        "sonner",
        "lucide-react",
        "class-variance-authority",
        "clsx",
        "tailwind-merge",
        "zod",
      ],
    },
  },
});
