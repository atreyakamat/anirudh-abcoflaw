# The phone app: Google Play and the App Store

One project makes both apps. The **App store builds** workflow makes the files. The store accounts, their fees, their agreements and the last press of "Submit" belong to the firm.

| | Android | iPhone |
|---|---|---|
| File | `.aab` for Google Play, `.apk` to install directly | Sent straight to TestFlight. An iPhone cannot install an APK. |
| Account | Google Play Console, one-time fee | Apple Developer Program, yearly fee |
| Just for Anirudh and staff | The `.apk`, or Play's **internal testing** | **TestFlight** |
| For clients too | Play production | App Store, public or **unlisted** (by link only) |

Open the accounts in the firm's name, not the developer's. Apple takes a firm only if it is a registered legal entity with a (free) D-U-N-S number. Otherwise Anirudh enrols in person, and the App Store shows his own name. Apple asks that apps with sensitive personal information come from whoever gives the service, not from a freelancer (guideline 5.1.1 ix). Google makes new *personal* accounts run a test with 12 people for 14 days before an app can go public. Internal testing has no such wait.

## Before either store

1. The website and its API are live (`docs/SUPABASE_SETUP.md`). Reviewers open the app and its privacy page.
2. Anirudh has read and agreed to the privacy page, sections 6 and 7 above all. The office has to act on deletion requests, which arrive as enquiries.
3. Client sign-in works only once WhatsApp is connected. Until then, offer the app to staff only.
4. Make a staff account for the reviewers, with made-up records, and take it away afterwards. The app also has "Try the demo" on its first screen.

## Android

1. On your own computer, in the project folder, in Git Bash: `bash native/scripts/make-android-key.sh`. **Keep a copy of the folder it makes.** Every update has to be signed with the same key.
2. In GitHub: **Settings > Secrets and variables > Actions > New repository secret**. Add `ANDROID_KEYSTORE` (the text in `keystore.txt`) and `ANDROID_KEYSTORE_PASSWORD` (the text in `password.txt`).
3. **Actions > App store builds > Run workflow**. Download `google-play` from the finished run.
4. To use it right away, install the `.apk` on the phone. Uninstall it before moving to the Play version, because Google signs that one again.
5. In Play Console: create the app, then **Testing > Internal testing**, upload the `.aab` and add people by email.

A file with `TEST-KEY` in its name comes from a pull request. Do not upload it.

## iPhone

No Mac is needed. GitHub builds the app on one of its own.

1. In the Apple account, **Identifiers**: register `com.abcoflaw.app` with Push Notifications. In App Store Connect: create the app with that identifier.
2. **Users and Access > Integrations > App Store Connect API**: make a team key with the **Admin** role, which Apple needs to make the signing certificate.
3. Add four GitHub secrets: `APPLE_API_KEY` (the text of the `.p8` file), `APPLE_API_KEY_ID`, `APPLE_API_ISSUER` and `APPLE_TEAM_ID`.
4. **Actions > App store builds > Run workflow**. The build shows up in TestFlight after Apple has processed it.

Without the four secrets the run still builds the app, opens it on a simulated iPhone and takes the store pictures, but sends nothing.

iPhones get staff alerts only when iOS lets the app check, which can take hours. Right-away alerts on iPhone need Apple's push service, which is not connected yet.

## Store page

Bar Council Rule 36 bars advocates from advertising, so the words stay plain: what the app does, no praise and no invitation to hire. Anirudh should approve them.

**Name:** AB & Co. Legal

**Short description (Google) / subtitle (Apple, 30 characters):** Consultations, files and updates / Consultations and case files

**Description:**

> The phone app of AB & Co. Legal, an advocate's office in Porvorim, Goa, for its staff and existing clients.
>
> Clients can ask for a consultation time, see its status, move or cancel it, and share files with the office.
>
> Staff can see the day's consultations, answer enquiries, keep client records and record payments.
>
> The app gives no legal advice. Sending a request or a message does not by itself make you a client.
>
> "Try the demo" opens a made-up practice, so you can look around without signing in.

**Category:** Business. **Price:** free. **Ads:** none. **Privacy policy:** `https://<site>/privacy`. **Account deletion (Google):** `https://<site>/privacy#delete`

**Pictures:** `iphone-screens` from App store builds (1320 x 2868), and the `store-` pictures in `emulator-screens` from the Android app run. Google refuses pictures more than twice as tall as wide, so that run also saves them in `google-play/` at 1200 x 2400. The icon and the banner are in `native/store/`.

## Privacy answers

Both stores ask what the app collects. All of it is tied to the person, used only to run the app, encrypted on the way, and never used for tracking or advertising.

| What | Google "Data safety" | Apple "App Privacy" |
|---|---|---|
| Name, email, phone number | Personal info | Contact Info |
| Files a person chooses to share | Files and docs | User Content |
| Descriptions of the matter, messages | Messages > Other in-app messages | User Content |
| Payments the office records | Financial info > Purchase history | Purchases |
| Account and device identifiers for sign-in and alerts | Device or other IDs, User IDs | Identifiers |

People can ask for deletion in the app and on the website. The app takes no payments.

## Later versions

Raise `version` in `native/app.json`. The build number counts up by itself.
