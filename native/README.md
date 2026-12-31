# AB & Co. Legal phone app

One native app for the practice and its clients, built with React Native (Expo) and TypeScript. It talks to the API in `backend/`.

## Who uses it

| Person | What they do in the app |
|---|---|
| Client | Sign in with a phone number and code, book, ask for a new time, cancel, share and open files, read articles and answers |
| Receptionist | See today and new requests, book for clients, send requests to the lawyer, move or cancel, record payments, keep client records and files |
| Lawyer | Confirm or decline, move, complete, keep private notes, see insights, write articles and answers |
| Admin | Everything above, plus staff accounts, office hours, automations and the activity log |

## Main flows

1. **Booking:** client asks for a time, the desk checks it, the lawyer confirms. Each step puts an alert in the other side's app, and the client gets a WhatsApp message once templates are set up.
2. **New time:** either side can ask. The slot is checked against the calendar, and the office confirms a time the client asked for.
3. **Reminders:** a day before (Office settings), the server moves a confirmed consultation to "Upcoming", alerts staff and messages the client. Client phones also remind by themselves.
4. **Demo:** "Try the demo" opens an invented practice kept in the phone's memory. No server, no real people.

## Try it

- **On a phone:** download `ab-co-legal-android` from the latest "Android app" run under Actions, unzip and install it.
- **With a server on your computer:** start the API (see the main README), join the same Wi-Fi, and enter your computer's address, like `192.168.1.20:3001`. Demo accounts are in the main README; a client can use `98765 43210` with code `123456`.

```bash
cd native
npm install
npm start          # Expo development server
npm run check      # types and unit tests
```

## Before real clients use it

- Build with `EXPO_PUBLIC_LAN_HTTP=0`, which leaves https as the only way to connect.
- Sign with the practice's own key. Test builds use Android's public debug key. The same key is needed for every later update, so keep a copy safe.
- Raise `version` and `android.versionCode` in `app.json` for each release.

## How it is kept safe

- Tokens live in the Android keystore. Staff access lasts 15 minutes and renews itself; a client signs in again after seven days.
- Case files are downloaded only when opened, kept in the app's private cache and wiped at every start and sign-out.
- Staff alerts come through Firebase right away when the build and the server are connected to it (`docs/SUPABASE_SETUP.md`), and from a check about every 15 minutes otherwise. Lock-screen alerts never name a client. An optional lock asks for a fingerprint or the phone's screen lock.
- Android backups are off, so nothing is copied to a Google account.

## Where things are

| Path | What |
|---|---|
| `src/app/` | Screens; the folder is the address (`staff/`, `client/`) |
| `src/lib/api.ts` | Requests, session renewal, error wording |
| `src/lib/flow.ts` | Status rules and roles, tested against the backend's own table |
| `src/lib/demo.ts` | The demo practice |
| `src/ui/` | Shared components and colours |
| `.maestro/` | Emulator tests that GitHub runs against the real API |

`mobile/` holds the older web wrapper (`com.abcoflaw.legal`). This app has its own id (`com.abcoflaw.app`), so both can be installed.
