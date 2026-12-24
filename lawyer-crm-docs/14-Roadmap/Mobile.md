# Mobile — Progressive Web App

The staff dashboard, public site and client portal ship as one installable PWA (Next.js, same origin as the web app). A native wrapper (Capacitor/Expo) is a later option; the PWA covers install, full-screen launch and shortcuts today.

## What is implemented

| Piece | Location |
|---|---|
| Web app manifest (standalone, shortcuts: Appointments, Calendar, Notifications) | `frontend/src/app/manifest.ts` → `/manifest.webmanifest` |
| Icons (any, maskable, Apple touch), generated from the brand mark | `frontend/public/icons/`, regenerate with `npm run pwa:icons -w frontend` |
| Viewport, theme colour (light/dark), iOS standalone meta | `frontend/src/app/layout.tsx` |
| Service worker | `frontend/public/sw.js` |
| Offline fallback page (self-contained, no JS bundle dependency) | `frontend/public/offline.html` |
| Registration + "new version available" prompt | `frontend/src/components/pwa/service-worker-register.tsx` |
| Install banner (Android/desktop native prompt, iOS Safari instructions) | `frontend/src/components/pwa/install-banner.tsx` |
| E2E coverage | `frontend/e2e/pwa.spec.ts` |

## Caching policy (privacy first)

This app holds client and case information, so the worker is deliberately conservative:

- **Never cached:** `/api/*`, authenticated pages and HTML navigations. A navigation that fails offline shows `/offline.html`.
- **Cache-first:** `/_next/static/*` (content-hashed) and `/icons/*`.
- **Stale-while-revalidate:** images, capped at 60 entries.
- Offline *data* access (reading appointments without a connection) is intentionally not provided yet. If it is added, it needs encrypted storage and a sign-out purge.

## Operating notes

- The worker registers **only in production builds** (`npm run build && npm run start`). In `next dev` it is skipped to avoid stale-asset confusion.
- To ship a new worker strategy, edit `sw.js` and bump `CACHE_VERSION`. `/sw.js` is served `no-cache`; installed apps check for updates when they return to the foreground and offer an "Update" toast.
- Install criteria: HTTPS (or localhost), manifest with 192/512 icons, registered worker. Production must be served over HTTPS.

## Next steps

1. Mobile-first dashboard shell: bottom tab bar, touch-sized lists, sheet-style notifications.
2. Web Push for new bookings and reminders (needs VAPID keys and a backend subscription endpoint).
3. Official WhatsApp Cloud API automation through n8n.

## Mobile-first dashboard (implemented)

- **Bottom tab bar** (`components/layout/mobile-tab-bar.tsx`): Today, Bookings, Clients, Alerts (live unread badge) and More (opens the full menu). Visible below `lg`, respects the iOS/Android safe area.
- **Top bar** slims to a brand title; the Pomodoro and camera widgets are desktop-only; the notification panel becomes a full-width sheet.
- **Lists as cards on phones, tables on desktop:** appointments (one-tap Confirm / Reject), clients, payments.
- **Dashboard** opens as "Today" with a 2-column metric grid and thumb-sized quick actions.
- Touch targets are at least 44px, inputs are 16px on phones (no iOS focus zoom), pages never scroll sideways.
- Removed a hard-coded "Backup: Verified Restorable" badge (nothing verified it) and fixed the dashboard health readout, which read the API envelope one level too shallow.

## Android app (APK)

`mobile/` is a Capacitor 7 shell that loads the hosted Next.js PWA, so web, PWA and Android ship from one deployment. If the server is unreachable the app shows a branded retry screen.

```bash
# one-time: JDK 21 + Android SDK (platform 35, build-tools). Then:
cd mobile && npm install
APP_URL=https://app.your-domain.com npm run apk:debug     # → mobile/dist/ab-co-legal-debug.apk
# Play Store / distribution build (needs your own keystore, never commit it):
APP_URL=https://app.your-domain.com KEYSTORE=/path/release.jks KEY_ALIAS=release KEYSTORE_PASSWORD=... npm run apk:release
npm run icons    # re-render launcher icons + splash from frontend/src/app/icon.svg
```

- `APP_URL` is baked into the build. Debug builds allow plain `http://` (LAN testing); release builds are https-only. **A production APK needs a deployed https origin.**
- Application id: `com.abcoflaw.legal`.
- Sideload: copy the APK to the phone and open it (allow "install unknown apps"), or `adb install mobile/dist/ab-co-legal-debug.apk`.
