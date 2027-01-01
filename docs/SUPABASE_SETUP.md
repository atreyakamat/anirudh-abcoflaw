# Supabase and Netlify: setup

Supabase keeps the data and the client files. Netlify runs the website and our API (this repository's `backend`) as one project, so there is no separate server to rent. The phone app talks to the same address.

```
Website and phone app  ->  Netlify (pages, and the API at /api/v1)  ->  Supabase (records, client files)
                                         |->  Firebase (alerts on staff phones)
                                         |->  WhatsApp (messages to clients)
```

Start with made-up data on the free plans. Move to real clients only after the checklist at the end.

## Who owns what

| Account | Owner | Cost |
|---|---|---|
| Supabase | The firm. Invite the developer as **Developer**. | Free for the trial, $25 a month for real clients |
| Netlify | The firm, or the developer for the trial | Free plan for the trial. Check the limits on Netlify's price page. |
| Firebase | The firm | Free for alerts |
| WhatsApp Business (Meta) | The firm | Per message |

The free Supabase plan pauses after a week without use and has no backups, so it must not hold real client records. Paid plans back up the database daily but **not** the stored files.

## 1. Connect Supabase to Netlify

In Netlify: **Project configuration > Environment variables**. Add these five. Mark the last three as secret. Never put them in the repository or in a chat.

| Name | Value |
|---|---|
| `SUPABASE_URL` | `https://<project>.supabase.co` |
| `SUPABASE_DB_HOST` | In Supabase, **Connect > Session pooler**: only the host, like `aws-0-ap-southeast-1.pooler.supabase.com` |
| `SUPABASE_DB_PASSWORD` | The database password, as it is. It can be reset under **Database > Settings**. |
| `SUPABASE_SECRET_KEY` | **Settings > API Keys**: a secret key (`sb_secret_...`). It opens everything. |
| `ADMIN_PASSWORD` | A new, long password for the first sign-in, with the username `admin` |

Do **not** set `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. They switch the website to Supabase's own sign-in, which the office does not use, and lock the staff out. Remove `BACKEND_URL` if it is there.

Then **Deploys > Trigger deploy > Deploy project**. That build makes the tables. Check that `https://<site>/api/v1/health/ready` says `ready`.

- Session keys are derived from the secret key, so replacing that key signs everyone out. Set `JWT_SECRET` and `JWT_REFRESH_SECRET` to choose them yourself.
- Any setting in the API's `.env.example` can be added the same way. All of them together must stay under 4 KB.
- Previews of pull requests answer `/api/v1/health` and nothing else. They never get the database.
- In Supabase, **Integrations > Data API**: turn it off. Nothing here uses it. The tables refuse it either way.

## 2. The phone app

Enter the website's address, `https://<site>`, as the practice address.

## 3. Reminder clock

Netlify runs `netlify/functions/due-work.mjs` every 15 minutes on the published site. There is nothing to set up. `supabase/scheduler.sql` is only for running the API as an ordinary server on a host that sleeps.

## 4. Speed

On Netlify's free plan the API runs in Ohio. Each screen needs several questions to the database, so the further away Supabase is, the slower the screens. The CI job prints the times with the database as far away as Singapore. To make it quicker, keep the Supabase project in **East US (Ohio)**, or run the functions near the database, which needs a paid Netlify plan (**Project configuration > Functions region**).

## 5. Alerts on staff phones

Without this, staff phones look for news about every 15 minutes. With it, they ring right away.

1. Create a Firebase project and add an Android app with the package name `com.abcoflaw.app`.
2. **Project settings > Service accounts**: generate a private key. Put its `project_id`, `client_email` and `private_key` in Netlify as `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`.
3. Download `google-services.json`. Save its whole text as the GitHub Actions secret `GOOGLE_SERVICES_JSON`, then run the **Android app** workflow again for a new install file.

Alerts never name a client, because they pass through Google and show on lock screens.

## 6. WhatsApp

Follow [WhatsApp-Cloud-API.md](../lawyer-crm-docs/08-Automation/WhatsApp-Cloud-API.md). Nothing is sent until each message has an approved template name on the server.

## The switches

**Automations** on the website and in the app (admin and lawyer) turns each of these on or off: booking alerts, enquiry alerts, booking messages to clients, reminders. Each one says what still has to be connected. The in-app inbox always fills, whatever the switches say.

## How private things stay private

- Every table has row level security with no policies, so Supabase's own web API gives nothing to anyone without the secret key. **A new table needs `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` in its migration.** The `supabase` check on every pull request fails without it.
- Client files sit in a private bucket under random names. Each download goes through the API, which checks who is asking. If someone opens the bucket to the public, the next scheduled run closes it.
- The lawyer's consultation notes are removed from every answer to anyone but the lawyer and the admin.
- Files over 4 MB go straight to a one-time address in that bucket, and the API checks them before they are kept.

## Before the first real client

- [ ] Supabase is on the paid plan and the firm owns it
- [ ] A copy of the database and of the files is kept somewhere else, and restoring it has been tried
- [ ] Everyone has their own account, and demo passwords are gone
- [ ] Two-step sign-in is on for Supabase, Netlify and GitHub
- [ ] The office has agreed how long records are kept
