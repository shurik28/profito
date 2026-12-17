# Profito as an installable app (PWA)

Profito can be added to the iPhone Home Screen straight from Safari. It opens full screen, with its own icon, like a native app.

## What is included

- `public/manifest.webmanifest` — name, colours, `standalone` display, icons.
- `public/icons/` — Home Screen icons generated from `public/profito-logo.svg` (180 px apple-touch, 192, 512, 512 maskable).
- iOS meta tags in `src/routes/__root.tsx` (standalone mode, title, status bar, `viewport-fit=cover`). The mobile tab bar already respects the bottom safe area.
- `public/sw.js` — a minimal service worker, registered in production only (`src/shared/pwa/register.ts`).
  - Caches only same-origin static files (`/assets/*`, `/icons/*`) and an offline page.
  - Page loads always go to the network; `/offline.html` shows only if there is no connection.
  - Never touches Supabase, fonts or any other cross-origin request, and never caches non-GET requests. Financial data is never stored by the service worker.
- `scripts/patch-server-bundle.js` (the production server wrapper) serves `.webmanifest` with the right type and `sw.js` with `no-cache` so updates roll out.

To release a new service worker behaviour, bump `VERSION` in `public/sw.js`.

## Install on iPhone

Requirements: the app is served over **HTTPS** (a service worker and Home Screen install need it; `localhost` is the only exception). Deploy to Hostinger on your domain with HTTPS enabled first.

1. Open the HTTPS address of Profito in **Safari** (not Chrome).
2. Tap the **Share** button.
3. Choose **Add to Home Screen**, keep the name "Profito", tap **Add**.
4. Open it from the new icon. It runs full screen without the Safari address bar.

Notes: iOS keeps the sign-in session inside the installed app separately from Safari, so you sign in once more. Email-link confirmations open in Safari, not in the installed app.

## Check it works

- Desktop Chrome → DevTools → Application → Manifest: no warnings, icons visible. Service Workers: `sw.js` activated (production build only).
- `npm run build && npm start`, then open `http://localhost:3000`.

## Later: a real App Store app (Capacitor)

If you need push notifications, Face ID or an App Store listing, the same web app can be wrapped with [Capacitor](https://capacitorjs.com/) into a native iOS shell. That requires:

- an **Apple Developer account, $99/year**, to use TestFlight and publish to the App Store;
- a Mac with Xcode to build and sign;
- adjusting auth redirects (Supabase) for the app's custom URL scheme.

The PWA is a good first step: nothing here needs to be thrown away.
