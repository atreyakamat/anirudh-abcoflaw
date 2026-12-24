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

## CRM features (web admin and app)

One codebase serves the admin web app and the Android app. Menu items follow the signed-in role.

| Area | Admin | Lawyer | Receptionist |
|---|---|---|---|
| Dashboard, appointments, calendar, clients, documents, payments, notifications, blogs, FAQs | ✓ | ✓ | ✓ |
| Appointment notes | ✓ | ✓ | — |
| Record payments, delete documents | ✓ | — | ✓ |
| Analytics | ✓ | ✓ | — |
| Staff accounts, automations, audit logs, settings | ✓ | — | — |

- **Appointment page** (`/appointments/[id]`): client contact shortcuts (call, WhatsApp, email), reschedule, valid next-status actions only (mirrors the backend transition rules), reason capture for reject/cancel, private notes, documents (upload and download), payments and full status history. On phones the actions sit in a sticky bar above the tab bar.
- **Clients:** add and edit with validation. **Documents:** searchable list with authenticated download.
- **Staff** (admin only): create accounts, change role, deactivate/reactivate, reset password. Deactivation and password resets sign the person out of every device.

### Fixes made while building this
- Confirm / Reject / Cancel / Complete called endpoints that did not exist (404). They now use `PUT /appointments/:id/status`.
- `GET /users` returned password hashes; it now returns a public user shape.
- Staff document uploads always failed on a foreign key (`Document.userId` references portal accounts); fixed.
- Uploads are now checked against their file signature, not just the declared MIME type, and downloads are authenticated, forced to download, and confined to the uploads directory.

## Android app (APK)

`mobile/` is a Capacitor 7 shell around the hosted web app. **On first launch the app asks for the server address and remembers it**, so one APK works against any deployment. If the server cannot be reached it shows a retry screen with a "Change server" option.

```bash
# one-time: JDK 21 + Android SDK (platform 35, build-tools). Then:
cd mobile && npm install
npm run apk:debug                                   # → mobile/dist/ab-co-legal-debug.apk
DEFAULT_SERVER_URL=https://crm.yourfirm.com npm run apk:debug   # prefill the address
APP_URL=https://crm.yourfirm.com npm run apk:debug              # pin the app to one server
# Distribution build (needs your own keystore, never commit it):
APP_URL=https://crm.yourfirm.com KEYSTORE=/path/release.jks KEY_ALIAS=release KEYSTORE_PASSWORD=... npm run apk:release
npm run icons    # re-render launcher icons and splash from frontend/src/app/icon.svg
```

- Release builds are https-only. Debug builds also accept `http://` for private/LAN addresses (so you can test against a dev machine).
- Application id: `com.abcoflaw.legal`.
- Sideload: copy the APK to the phone and open it (allow "install unknown apps"), or `adb install mobile/dist/ab-co-legal-debug.apk`.
- **A production deployment needs a public https host.** The app cannot reach `localhost` on your computer from a phone.
