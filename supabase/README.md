# Supabase

Schema lives in `migrations/`. Free tier notes: no automatic backups and the project pauses after about a week of no use, so export your data regularly (Settings -> Export) and open the app weekly during the beta.

## First-time setup (you do this once, in the Supabase dashboard)
1. Create a free project. Copy the URL and the `anon` key into `apps/mobile/.env.local` (as `EXPO_PUBLIC_*`) and `apps/web/.env.local`.
2. Copy the `service_role` key into `apps/web/.env.local` only. It must never go in the mobile app.
3. Run `migrations/0001_init.sql` in the dashboard SQL editor (or with the Supabase CLI: `supabase db push`).
4. Authentication -> Providers: keep Email on. For Google, see below.

## Sign-in settings (Supabase dashboard -> Authentication)
- **Confirm email** (Sign In / Providers -> Email): when on, new people must open an emailed link before they can sign in, and the app shows "Check your email". The free built-in email sender allows only a few emails an hour, so for a private beta with friends either turn this off, or set up your own SMTP sender. The app handles both.
- **Site URL / redirect URLs**: the confirmation link opens this address. Until "Forgot password" and deep links are built it only needs to land somewhere sensible, for example the Vercel URL.
- **Password length**: the app asks for at least 8 characters when creating an account.

Row-level security is on for every table: a signed-in user can only read and write their own rows.

## Google sign-in (once)
The phone app opens Google in the browser and comes back to `reset://auth`. Until these steps are done, "Continue with Google" says it is not switched on. Nothing needs rebuilding afterwards.

1. Google Cloud console (console.cloud.google.com): create a project, then set up the consent screen (app name RE:SET, your support email, audience External). While it is in "Testing", add each tester's Gmail address as a test user, or publish it.
2. Credentials -> Create credentials -> OAuth client ID -> type **Web application** (not Android: Supabase does the talking to Google). Authorised redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`.
3. Supabase -> Authentication -> Sign In / Providers -> Google: switch it on and paste the Client ID and Client Secret. The secret goes only here, never into the app or git.
4. Supabase -> Authentication -> URL Configuration -> Redirect URLs: add `reset://auth`.

Good to know:
- Deleting a Google account asks for the phone's fingerprint or PIN, then for Google again. A phone with no screen lock has only the Google step, which may not ask for a password.
- The computer app has no Google button, so an account made with Google cannot be opened there.
- A Google sign-in and an email account with the same address become one account. With "Confirm email" off, anyone can make an email account with someone else's address first, so turn it back on before opening the app to strangers.

## Sync (`0006_sync.sql`)
The app writes only through the `sync_push` function and reads `sync_items`. Signed-out requests are refused, and signed-in people cannot delete rows (a removed record stays as a marker so other devices learn about it). Deleting a user under Authentication -> Users removes all their synced data.

## Deleting an account (`0007_delete_account.sql`)
"Delete account" in the app calls the `delete_my_account` function, which removes the signed-in person from `auth.users`; their rows in every table go with them. It needs no server code or secret key. Any new table that belongs to a person must reference `auth.users` with `on delete cascade`, or deleting will fail or leave rows behind.
