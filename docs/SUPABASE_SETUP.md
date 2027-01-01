# Supabase plus our server: setup

Supabase keeps the data and the client files. Our API (this repository's `backend`) is the only thing that talks to it. The website and the phone app talk to the API.

```
Website and phone app  ->  API server  ->  Supabase (records, client files, reminder clock)
                                  |->  Firebase (alerts on staff phones)
                                  |->  WhatsApp (messages to clients)
```

Start with made-up data on the free plans. Move to real clients only after the checklist at the end.

## Who owns what

| Account | Owner | Cost |
|---|---|---|
| Supabase | The firm. Invite the developer as **Developer**. | Free for the trial, $25 a month for real clients |
| Server (Fly.io or similar) | The firm, or the developer for the trial | A few dollars a month. Check the host's price page. |
| Firebase | The firm | Free for alerts |
| WhatsApp Business (Meta) | The firm | Per message |

The free Supabase plan pauses after a week without use and has no backups, so it must not hold real client records. Paid plans back up the database daily but **not** the stored files.

## 1. Supabase

1. Create a project in the **Mumbai** region. Save the database password in a password manager.
2. **Connect > Session pooler**: copy the address (port 5432) and put the password in. Add `?schema=public&sslmode=require` at the end. Use it for both `DATABASE_URL` and `DIRECT_URL`. Special characters in the password must be percent-encoded.
3. **Settings > API Keys**: create a **secret key** (`sb_secret_...`) for `SUPABASE_SECRET_KEY`. It opens everything, so it only ever goes on the server.
4. `SUPABASE_URL` is `https://<project>.supabase.co`.
5. **Integrations > Data API**: turn it off. Nothing here uses it. The tables refuse it either way.

The server creates the tables and the private `client-files` bucket when it first starts.

## 2. The server

`fly.toml` in the repository root is ready for Fly.io in Mumbai. Any host that runs `backend/Dockerfile` works too. From the repository root:

```bash
fly launch --copy-config --no-deploy
fly secrets import      # paste NAME=value lines, then press Ctrl+D
fly deploy
```

| Name | Value |
|---|---|
| `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | From step 1 |
| `JWT_SECRET`, `JWT_REFRESH_SECRET`, `SCHEDULER_SECRET` | Three different long random values: `openssl rand -hex 32` |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | The first sign-in. The server refuses to start with an example password. |
| `FRONTEND_URL`, `CORS_ORIGINS` | The website's address |

Check that `https://<server>/api/v1/health/ready` answers. Demo accounts are never loaded in production.

## 3. The website and the app

1. In Netlify, set `BACKEND_URL` to `https://<server>` and deploy the site again.
2. In the phone app, enter `https://<server>` as the practice address.

This puts sign-in and booking on the live site, so do it only when the trial has gone well.

## 4. Reminder clock

The server looks for due reminders every 15 minutes while it is awake. To have Supabase start them as well, open `supabase/scheduler.sql`, fill in the two values and run it in the SQL Editor.

## 5. Alerts on staff phones

Without this, staff phones look for news about every 15 minutes. With it, they ring right away.

1. Create a Firebase project and add an Android app with the package name `com.abcoflaw.app`.
2. **Project settings > Service accounts**: generate a private key. Put its `project_id`, `client_email` and `private_key` on the server as `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`.
3. Download `google-services.json`. Save its whole text as the GitHub Actions secret `GOOGLE_SERVICES_JSON`, then run the **Android app** workflow again for a new install file.

Alerts never name a client, because they pass through Google and show on lock screens.

## 6. WhatsApp

Follow [WhatsApp-Cloud-API.md](../lawyer-crm-docs/08-Automation/WhatsApp-Cloud-API.md). Nothing is sent until each message has an approved template name on the server.

## The switches

**Automations** on the website and in the app (admin and lawyer) turns each of these on or off: booking alerts, enquiry alerts, booking messages to clients, reminders. Each one says what still has to be connected. The in-app inbox always fills, whatever the switches say.

## How private things stay private

- Every table has row level security with no policies, so Supabase's own web API gives nothing to anyone without the secret key. **A new table needs `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` in its migration.** The `supabase` check on every pull request fails without it.
- Client files sit in a private bucket under random names. Each download goes through the API, which checks who is asking. If someone opens the bucket to the public, the server closes it at its next start.
- The lawyer's consultation notes are removed from every answer to anyone but the lawyer and the admin.
- Files uploaded to the server's own disk before the move stay there and still open. They are not copied to Supabase.

## Before the first real client

- [ ] Supabase is on the paid plan and the firm owns it
- [ ] A copy of the database and of the files is kept somewhere else, and restoring it has been tried
- [ ] Everyone has their own account, and demo passwords are gone
- [ ] Two-step sign-in is on for Supabase, the server host, Netlify and GitHub
- [ ] The office has agreed how long records are kept
