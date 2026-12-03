# Google Cloud setup (one time)

Do every step signed in as **vatsalharkhani3@gmail.com**. Never add a billing account or start a paid trial; the project must show no linked billing account. Keep the Client secret private: it goes into Render only, never into chat, email or GitHub.

## 1. Create the project
1. Open https://console.cloud.google.com and accept the terms if asked.
2. Top bar › project picker › **New project**. Name: `Property Inspection`. Click **Create**, then select it in the project picker.

## 2. Turn on the 3 APIs
APIs & Services › **Library**. Search each name, open it, click **Enable**:
- Google Drive API
- Google Sheets API
- Gmail API

## 3. Google Auth Platform (consent screen)
Search for **Google Auth Platform** in the top search bar › **Get started**.
- App name: `B. Chanda Realty Inspections`
- User support email: vatsalharkhani3@gmail.com
- Audience: **External**
- Contact email: vatsalharkhani3@gmail.com › agree › **Create**

## 4. Scopes (what the app may do)
Google Auth Platform › **Data Access** › **Add or remove scopes**. Tick or paste:
- `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` (sign-in)
- `https://www.googleapis.com/auth/drive.file` (only files this app creates)
- `https://www.googleapis.com/auth/gmail.send` (send only, cannot read email)

Click **Update**, then **Save**.

## 5. Who can sign in
Google Auth Platform › **Audience**:
1. **Test users › Add users**: vatsalharkhani3@gmail.com and saichandaconsult@gmail.com (the boss's Google account). Save.
2. Click **Publish app** › Confirm, so the status shows **In production**.
   - Why: in Testing, Google's sign-in permission expires every 7 days and the system would stop until someone reconnects.
   - Google will show an "unverified app" warning when you connect. That's expected for a private app used by 2 people: click Advanced › Go to the app.
   - If **Publish app** is greyed out, tell the developer; do not request verification yet.

## 6. Create the login keys (OAuth client)
Google Auth Platform › **Clients** › **Create client**.
- Application type: **Web application**
- Name: `Inspection server`
- Authorized redirect URIs: leave empty for now. The developer will give you the exact address after the Render server exists.

Click **Create**, then **Download JSON** and keep the file somewhere private. It holds the **Client ID** and **Client secret**, which you will paste into Render later.

## Done when
- [ ] Project `Property Inspection` exists and is selected
- [ ] Drive, Sheets and Gmail APIs show "Enabled"
- [ ] Audience is External and **In production** (or tell the developer it's greyed out)
- [ ] Both emails are listed as test users
- [ ] The OAuth client JSON is downloaded and kept private

## Current state (2026-12-03)
- **Connected and live.** Owner account vatsalharkhani3@gmail.com granted Drive (app files only) + Gmail send.
  Render has GOOGLE_CLIENT_SECRET (secret ending `afkL`, the only one; older secrets deleted) and GOOGLE_REFRESH_TOKEN.
- Live test passed: invite email, tenant form on Cloudflare, direct-to-Drive uploads, submit, PDF, tenant + office emails,
  admin sign-in, countersign, final email. Test record: INS-20261203-5BU45H (can be archived in the admin).
- To reconnect Google later (e.g. after a password change): open /api/v1/setup/google, sign in as the owner, and replace
  GOOGLE_REFRESH_TOKEN in Render with the new key.
- Project: `Property Inspection`, ID `property-inspection-516607`, **no billing account linked**.
- APIs enabled: Drive, Sheets, Gmail.
- Branding: app name, support/contact email, home page, privacy policy and terms links on the tenant site; authorized domains `property-inspection-system.onrender.com` and `vatsalharkhani5911.workers.dev`.
- Scopes: openid, userinfo.email, userinfo.profile, drive.file, gmail.send.
- Audience: External, **In production** (unverified; fine for the 2 people who sign in; Google shows an "unverified app" warning to click through). Test users: vatsalharkhani3@gmail.com, saichandaconsult@gmail.com.
- OAuth client `Inspection server` (Web application). Client ID is in Render as `GOOGLE_CLIENT_ID`. Redirect URIs:
  - `https://property-inspection-system.onrender.com/api/v1/auth/google/callback`
  - `https://property-inspection-system.onrender.com/api/v1/setup/google/callback`
- Owner action: paste `GOOGLE_CLIENT_SECRET` into Render (Environment). `GOOGLE_REFRESH_TOKEN` comes from the one-time connection page once that feature ships.
- Before go-live: add a new client secret and disable the first one.
