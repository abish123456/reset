# RE:SET

Take control. Stay consistent. A personal accountability app: offline first, no AI, calm wording.

## What is in this repo

| Path | What it is |
|---|---|
| `apps/mobile` | Expo / React Native app (Android first). Also builds for web, which the desktop app reuses. |
| `apps/desktop` | Tauri shell around the mobile app's web build. Needs Rust and the Microsoft C++ build tools. |
| `apps/web` | Next.js on Vercel. Thin API only: account deletion, data export, anything needing a secret. |
| `packages/core` | The rules, shared by every app and unit tested: quick-add parsing, reminder ladder, What now, work clock, attendance and streaks. No UI, no network. |
| `supabase/` | Database schema with row-level security. |
| `prototype/` | The clickable HTML prototype (29 screens, mobile and desktop). The visual reference. |
| `docs/` | Architecture decisions and the task backlog. |

## Run it

```powershell
npm install
npm run check          # typecheck + tests for everything
npm run dev:mobile     # Expo. Press "a" for Android, "w" for web
npm run dev:web        # Next.js API on http://localhost:3000
```

The app runs fully offline with no setup. Sync only turns on once you add Supabase keys (see `supabase/README.md` and `.env.example`).

Desktop: install Rust (https://rustup.rs) and the Microsoft C++ build tools, then `npm run dev:desktop`. For the Windows installer, `npm run build -w @reset/desktop`; it lands in `apps/desktop/src-tauri/target/release/bundle/nsis/`.

## Rules of the house
- Keep logic in `packages/core` with a test. Screens only display it.
- RE:SET stays calm: neutral wording, never more than 3 notifications per activity, pausing is not failing.
- Optional features (like the Work module) are modules with one entry point, never replacements of core screens.
- Never put the Supabase service key in the mobile app or in git.

See `docs/architecture.md` and `docs/backlog.md`.
