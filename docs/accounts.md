# Accounts: sign in with Google or email

Signing in is optional. It saves a player's name, avatar and preferences (host settings, brushes, palette, theme, size and the like) so they follow them to any browser. Games stay peer to peer and never go through the account server.

Accounts run on **Supabase** (free plan). Until `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are set, the sign-in box is hidden and everything works as before.

## Why Supabase and not Cloudflare

At this game's size, both cost $0. Supabase's free plan includes sign-in with Google and email, a Postgres database, and up to 50,000 monthly active users. Cloudflare has no sign-in service for players: the Worker would need hand-written Google login, email codes and sessions, stored in D1, plus an email provider anyway. That's more code to maintain, and more ways to get security wrong.

The catches with the free plan:

- **It pauses after a week with no traffic.** Sign-in then stops working until you click **Restore** in the Supabase dashboard. The game itself keeps working either way. The Pro plan ($25/month) never pauses.
- **Its built-in email only reaches your own team's addresses, a few per hour.** To email real players you have to connect your own email sender (step 4). Resend's free tier, 3,000 emails a month and 100 a day, is enough.

## 1. Create the Supabase project

1. Sign up at [supabase.com](https://supabase.com) and create a project on the free plan. Pick the region closest to most players.
2. Open **SQL Editor**, paste the contents of [`supabase/schema.sql`](../supabase/schema.sql) and run it. This creates the `profiles` table, where each player can read and change only their own row. If you ran an older version of the file, run it again to add the `config` column for preferences; until then, preferences fail to save.
3. Open **Project Settings → API Keys**. Copy the **Project URL** (`https://<ref>.supabase.co`) and the **publishable key** (`sb_publishable_…`). The publishable key is meant to be public: the database's row rules protect the data. Never put the `secret` / `service_role` key in the app.

## 2. Allow the app's addresses

In **Authentication → URL Configuration**:

- **Site URL**: `https://legitminh.com/chaos.gallery/`
- **Redirect URLs**: add
  - `https://legitminh.com/chaos.gallery/**`
  - `http://localhost:5173/**` (local development)
  - any other address you serve the app from, such as a Pages preview

Google sign-in only returns players to addresses on this list.

## 3. Google sign-in

1. In [Google Cloud Console](https://console.cloud.google.com), create a project (or pick one), then open **Google Auth Platform** (formerly *APIs & Services → OAuth consent screen*).
2. **Branding**: set the app name ("chaos gallery"), a support email, and add `supabase.co` and `legitminh.com` as authorized domains.
3. **Audience**: choose **External**. Then **Publish app**. Until you publish, only test users you list can sign in.
4. **Data access**: the default `openid`, `email` and `profile` scopes are all the app needs. These don't require Google's verification review.
5. **Clients → Create client → Web application**:
   - **Authorized JavaScript origins**: `https://legitminh.com` and `http://localhost:5173`
   - **Authorized redirect URIs**: `https://<ref>.supabase.co/auth/v1/callback` (the exact URL is shown on Supabase's Google provider page)
6. Copy the **Client ID** and **Client secret**.
7. In Supabase, open **Authentication → Sign In / Providers → Google**, turn it on, paste the ID and secret, and save.

## 4. Email sign-in (one-time code)

Players type their email, get a code, and type it back. There's no link to click, so it also works when the email is opened on a different device, and inside the installed app.

1. **Email sender**: Supabase's built-in sender only reaches your team. For example, with [Resend](https://resend.com):
   1. Create an account, add `legitminh.com` as a domain, and add the DNS records it shows to your domain.
   2. Create an API key.
   3. In Supabase, open **Authentication → Emails → SMTP Settings** and turn on custom SMTP. Use host `smtp.resend.com`, port `465`, username `resend`, password = the API key, sender e.g. `login@legitminh.com`, sender name `chaos gallery`.
   4. Then raise the email rate limit under **Authentication → Rate Limits** (for example to 30 per hour).
2. **Email templates**: under **Authentication → Emails → Templates**, the email has to show the code. Edit both **Magic Link** (used for returning players) and **Confirm signup** (used for a player's first sign-in) to contain `{{ .Token }}`, for example:

   Subject: `your chaos gallery code`

   ```html
   <p>your chaos gallery sign-in code:</p>
   <h2>{{ .Token }}</h2>
   <p>it expires in an hour. if you didn't ask for it, ignore this email.</p>
   ```

3. Leave the **Email** provider on (it is by default). Under it, a 6-digit code is the usual length. The app accepts any length.

## 5. Connect the app

**Deployed site**: in GitHub, open the repository's **Settings → Secrets and variables → Actions → Variables** and add:

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | `https://<ref>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` |

Then re-run the **pages** workflow, or push to `main`. They're variables rather than secrets because they end up in the public page anyway.

**Local development**: create a `.env` file in the project root:

```sh
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…
```

## 6. Check it

1. Open the site. Under the name box there's a box with **sign in with google** and **sign in with email**.
2. Sign in with Google. You come back to the home screen, which says "signed in as …".
3. Change your name. In Supabase, **Table Editor → profiles** shows the new name within a second.
4. Open the site in a private window, sign in with email using the same address, and check that your name and avatar appear.

## How it behaves

- On first sign-in, the name, avatar and preferences already in the browser are saved to the account.
- On later sign-ins, on any device, the account's saved name, avatar and preferences replace the browser's.
- Name and avatar edits while signed in are saved to the account about a second after the player stops typing; other preference changes within a few seconds.
- Signing out (or the session ending) wipes the name, avatar and preferences from the browser, and the player starts over with a new random name and default settings. Nothing from one account carries over to the next sign-in.
- Players in the same lobby never see each other's email addresses. Only the name and avatar are shared, as before.
