# Backlog

Copy these into GitHub Issues when the private repo exists. Order matters. Size: S under a day, M a few days, L about a week.
Screens to build are in `prototype/` (open `prototype/index.html`). Each ticket says which screen to match.

## M0. Foundation (done in the scaffold)
- [x] Monorepo with mobile, web, desktop shell, shared core, Supabase schema, CI
- [x] Core rules with tests: quick add, reminder ladder, What now, work clock, attendance
- [x] Database schema with row-level security
- [ ] Create private GitHub repo and push (needs your OK and your GitHub login)
- [ ] Create free Supabase project and add keys (you do this once; steps in `supabase/README.md`)
- [ ] Install Rust so the desktop shell can build

## M1. Daily loop on one phone, no accounts (offline only)
- [x] S  Navigation: tab bar (Home, Today, Quick add, Insights, Settings). Today and Insights are placeholders
- [x] M  Local database with `expo-sqlite` on phones, browser storage on web/desktop; repository layer in `@reset/core` tested against real SQLite
- [x] M  Home: What now, Big 3, missed card, water tile, Bad Day Mode. Review button on the missed card done. Still to do: Focus and Spent tiles (need M2), notification bell
- [x] M  Today: plan vs reality timeline. Tasks get a start time and length (Plan it); finished tasks are drawn ending when ticked off, their length shows once time tracking exists (M2 Focus)
- [x] M  Tasks: add, complete, tomorrow, park (opens from Home "See all tasks"; the Today tab is still a placeholder)
- [x] S  Quick add sheet with live parsing: days ("tomorrow", "friday"), estimates ("90 min"), glasses of water, type override. Saves "chai 20" as an expense
- [x] M  Why skip one-tap reasons (seven reasons, smallest version or move to tomorrow)
- [x] M  Daily Reset (2 steps) and Day closed. Reschedule is a fixed "In 3 days" for now (no date picker yet); Drop is a soft delete
- [x] M  Local notifications: reminder ladder (+10, +30), quiet hours, leave days (today/tomorrow), Daily Reset nudge at 21:00, held during focus, essentials only on a bad day, tasks marked missed quietly once the ladder has passed, action buttons Done / Snooze 10 / Skip. Built and tested in the browser (inbox only); NOT yet tried on a real phone. Not scheduled yet: Weekly Reset and Purchase Pause (features not built)
- [x] S  Bad Day Mode: per day (switches off tomorrow), essential flag, Essentials list on Home, Today narrowed to essentials. Reminders will pause in it once they exist
- [x] S  Notification inbox (bell on Home, unread badge, grouped by day) and notification settings. A test reminder button is on the settings screen

## M2. Money, focus, privacy
- [x] M  Money: add and delete expenses, daily and weekly limits (amber from 85%, never red), by-category totals, optional savings goal. Purchase Pause: 24-hour cooling-off, Need/Want/Impulse tag, budget check, skip / move to goal / buy (buy unlocks after the wait), "kept this month", reminder when the time is up (inbox on web, real notification on phones - not tried on a phone yet). Home Spent tile and Daily Reset show today's spend. Browser-tested
- [x] M  Focus: Just start 5-minute session (pause, keep going, park a thought), session history and parked thoughts. Running session is saved so it survives closing the app. Time counts towards the task (feeds Today lane lengths). Still to do: Focus tile on Daily Reset, held reminders (needs notifications)
- [x] M  Weekly Reset: Monday-to-today summary (done, focus, spent, days closed, energy) with change against last week, biggest blocker with its sample size, one change for next week, up to 3 focus areas, shown on Home all week; Sunday 18:00 reminder and Home card. Fresh Start: offered after 3 days away (and from Settings); parks open tasks, clears missed marks, deletes nothing. Browser-tested, NOT tried on a phone. Not done: Sunday card/reminder only unit-tested (needs a real Sunday), no streaks yet so Fresh Start makes no streak claims
- [x] M  Insights with sample sizes ("pattern, not cause")
- [x] S  App lock (biometrics or device PIN)
- [x] M  Export my data (JSON and CSV). Needed before trusting free-tier Supabase
- [x] M  Goal-first onboarding

## M3. Accounts and sync
- [x] M  Email and password sign-in. Optional account in Settings (sign in, create account, "check your email", sign out). Session kept in secure storage and restored on launch. Signing out never touches local data. Browser-tested with a fake account server (build with `EXPO_PUBLIC_FAKE_AUTH=1`) and then against the real Supabase project (sign-up, reload, sign-out, wrong and right password, duplicate email; the sign-up trigger made the profile row). Confirm email was switched off in Supabase for the beta. NOT yet tried on a phone. Not done: "Forgot password" (needs a reset page in `apps/web` and the redirect URL allowed in Supabase), Google sign-in is the next item. Signing in as a different person on a phone that already has data needs a rule when sync is built
- [ ] M  Google sign-in
- [x] L  Sync: works offline and sends changes when it can; the newest change to a record wins. Covers tasks, skip reasons, focus sessions, parked thoughts, expenses, Purchase Pauses, money settings, daily records, water, Bad Day Mode, leave days, weekly record and onboarding goals. App lock, notification settings, inbox and a running timer stay on the device. A different account on a phone with data has to confirm before anything is mixed. Tested: unit tests (memory and SQLite), migration and access rules on a local Postgres, two pretend phones in the browser, then signed in against the real Supabase project with the real build (first upload, second phone, edits, a delete and an offline spell, checked in the database). NOT yet tried on a phone
- [x] S  Sync status in Settings and on the Account screen (synced, waiting, could not sync, paused), with "Sync now"
- [ ] S  "I already have an account" on the first onboarding screen. Today a new phone has to get past onboarding before signing in, and any starter tasks made there are added to the account
- [ ] S  Water from two phones on the same day: the later count replaces the earlier one, it does not add up
- [ ] M  Account deletion and data export API routes in `apps/web`

## M4. Work module (optional, switchable in Settings)
- [ ] M  Tasks with Start/Pause/Resume/Done clock and `time_entries`
- [ ] M  Projects linked to goals
- [ ] M  Time reports (week bars, by project)
- [ ] M  Attendance calendar, Leave pauses streaks and reminders

## M5. Desktop
- [ ] M  Responsive desktop layout with sidebar (prototype: desktop mode)
- [ ] M  Tauri: system notifications, tray, global Quick add shortcut (Ctrl+K)
- [ ] S  Windows installer build

## M6. Private beta
- [ ] M  Android build with EAS free tier, share with friends
- [ ] S  Crash and feedback channel
- [ ] S  Weekly "open the app" reminder so the free Supabase project does not pause

## Parked ideas
Calendar sync, widgets, wear support, shared goals with a friend, paid plan.
