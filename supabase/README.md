# Supabase

Schema lives in `migrations/`. Free tier notes: no automatic backups and the project pauses after about a week of no use, so export your data regularly (Settings -> Export) and open the app weekly during the beta.

## First-time setup (you do this once, in the Supabase dashboard)
1. Create a free project. Copy the URL and the `anon` key into `apps/mobile/.env.local` (as `EXPO_PUBLIC_*`) and `apps/web/.env.local`.
2. Copy the `service_role` key into `apps/web/.env.local` only. It must never go in the mobile app.
3. Run `migrations/0001_init.sql` in the dashboard SQL editor (or with the Supabase CLI: `supabase db push`).
4. Authentication -> Providers: keep Email on; add Google when you reach milestone M2.

## Sign-in settings (Supabase dashboard -> Authentication)
- **Confirm email** (Sign In / Providers -> Email): when on, new people must open an emailed link before they can sign in, and the app shows "Check your email". The free built-in email sender allows only a few emails an hour, so for a private beta with friends either turn this off, or set up your own SMTP sender. The app handles both.
- **Site URL / redirect URLs**: the confirmation link opens this address. Until "Forgot password" and deep links are built it only needs to land somewhere sensible, for example the Vercel URL.
- **Password length**: the app asks for at least 8 characters when creating an account.

Row-level security is on for every table: a signed-in user can only read and write their own rows.

## Sync (`0006_sync.sql`)
The app writes only through the `sync_push` function and reads `sync_items`. Signed-out requests are refused, and signed-in people cannot delete rows (a removed record stays as a marker so other devices learn about it). Deleting a user under Authentication -> Users removes all their synced data.

## Deleting an account (`0007_delete_account.sql`)
"Delete account" in the app calls the `delete_my_account` function, which removes the signed-in person from `auth.users`; their rows in every table go with them. It needs no server code or secret key. Any new table that belongs to a person must reference `auth.users` with `on delete cascade`, or deleting will fail or leave rows behind.
