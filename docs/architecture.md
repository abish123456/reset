# Architecture decisions

Confirmed with the owner on 2026-12-21 unless marked **proposed**.

## Stack
- **Mobile:** Expo / React Native, TypeScript. Mostly Android friends for a private beta. iPhone testing needs a paid Apple developer account, so it waits.
- **Backend:** Supabase (Auth, Postgres, Storage). Free tier.
- **API layer:** Next.js on Vercel, kept thin. Vercel's free Hobby plan is non-commercial: revisit before charging.
- **Desktop:** Tauri from the start.
- **Budget:** free tiers only for now.

## Decisions made while scaffolding (proposed, change freely)
1. **One UI codebase.** The desktop app wraps the web build of `apps/mobile` (Expo can render to web). The prototype's desktop sidebar layout becomes a responsive layout inside the same app, not a second app. Saves the solo builder a whole codebase. Revisit only if the web build cannot meet desktop needs (tray, global shortcut are handled in Tauri, not in the UI).
2. **Rules live in `packages/core`.** Plain TypeScript, no dependencies, unit tested. Same code runs on phone, desktop and server.
3. **Offline first.** The device is the source of truth; Supabase is for sync and backup. Every row has a client-made UUID, `updated_at`, and `deleted_at` (soft delete). Nothing is hard-deleted.
4. **Local storage:** `expo-sqlite` (milestone M1). **Sync (M3, built):** our own engine in `packages/core/src/sync.ts`. The server keeps one table, `sync_items`, with one row per record holding the record as the app stores it. The newest change wins (by the time the device made it), deletes are kept as markers, and every accepted change gets the next number so a device only asks for what is new. The typed tables from the first migrations (`tasks`, `expenses` and so on) are not written by the app: they lacked several fields, and their trigger replaces `updated_at` with the server time, which breaks newest-wins. Anything server-side that needs the data reads `sync_items`. PowerSync stays an option if this gets painful.
5. **Tokens in secure storage** (`expo-secure-store` on Android and iOS, `localStorage` on web/desktop). App lock via biometrics or device PIN in M2.
6. **Row-level security everywhere.** A signed-in user can only read and write their own rows. Verified against an in-memory Postgres test during scaffolding.
7. **The Work module is optional** (tasks with a clock, projects, time reports, attendance). It has one entry point and can be switched off. Its tables are `projects`, `tasks`, `time_entries`, `attendance`.

## Free-tier cautions
- Supabase free: no automatic backups, project pauses after about a week idle. Build Export early (M2) and open the app weekly during the beta.
- Vercel Hobby: non-commercial use only.

## Not built yet
Google sign-in, "Forgot password", the Work module, the desktop shell. See `backlog.md`.
