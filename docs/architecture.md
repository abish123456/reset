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
4. **Local storage:** `expo-sqlite` (milestone M1). Sync engine is milestone M3: start with a simple last-write-wins push/pull by `updated_at` against Supabase; PowerSync's free plan stays an option if that gets painful. Not confirmed.
5. **Tokens in secure storage** (`expo-secure-store` on Android and iOS, `localStorage` on web/desktop). App lock via biometrics or device PIN in M2.
6. **Row-level security everywhere.** A signed-in user can only read and write their own rows. Verified against an in-memory Postgres test during scaffolding.
7. **The Work module is optional** (tasks with a clock, projects, time reports, attendance). It has one entry point and can be switched off. Its tables are `projects`, `tasks`, `time_entries`, `attendance`.

## Free-tier cautions
- Supabase free: no automatic backups, project pauses after about a week idle. Build Export early (M2) and open the app weekly during the beta.
- Vercel Hobby: non-commercial use only.

## Not built yet
Sync, sign-in, local database, notifications, every screen except a first Home. See `backlog.md`.
