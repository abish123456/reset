# Backlog

Copy these into GitHub Issues when the private repo exists. Order matters. Size: S under a day, M a few days, L about a week.
Screens to build are in `prototype/` (open `prototype/index.html`). Each ticket says which screen to match.

## M0. Foundation (done in the scaffold)
- [x] Monorepo with mobile, web, desktop shell, shared core, Supabase schema, CI
- [x] Core rules with tests: quick add, reminder ladder, What now, work clock, attendance
- [x] Database schema with row-level security
- [ ] Create private GitHub repo and push (needs your OK and your GitHub login)
- [ ] Create free Supabase project and add keys (you do this once; steps in `supabase/README.md`)
- [x] Install Rust so the desktop shell can build (with Microsoft C++ build tools)

## M1. Daily loop on one phone, no accounts (offline only)
- [x] S  Navigation: tab bar (Home, Day, Quick add, Health, Insights). Settings is a gear on Home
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
- [x] M  Repeating tasks (every day, weekdays, weekly): pick in Quick add or type "walk every day", with an optional reminder time. Each day gets its own copy, a missed day does not pile up, the task list shows "done 5 of last 7", and the task menu stops it. Daily Reset and Fresh Start leave them alone. Browser-tested, NOT tried on a phone
- [x] S  Water reminders: off until switched on; spread out to reach the target, or every 1, 2 or 3 hours, between two times; stops at the target and on leave days, and today in Bad Day Mode. Set on the Water screen. Browser-tested, NOT tried on a phone
- [x] S  Reminders after days without opening the app: habits and water are still scheduled 3 days ahead, and a notice on the 4th morning now asks you to open RE:SET. Alarms and sleep reminders run 7 days ahead. NOT tried on a phone
- [x] L  Travel, automatic (stage 9, Android): off until switched on. Save where each place is while you are there; the phone notices leaving and reaching them, even with the app closed, and offers the trip to save (nothing is recorded by itself). Reaching the office offers your In time. Optional distance measuring from Leaving to Arrived. Positions and routes stay on the phone. Own native module in `apps/mobile/modules/reset-geo`. Browser-tested with pretend location. On an Android 16+ emulator: permissions, saving places and distance measuring (app in background) worked. Noticing leave/arrive NOT proven anywhere: it needs Google's Location Accuracy, which was not switched on there. NOT tried on a phone; noticing can lag a few minutes
- [x] M  One place for Confirm, Snooze and Skip (tasks, water, sleep, own alarms): buttons on the phone notification and in Alerts, "Coming up". Only Confirm records anything. Snooze 5, 10, 15 or 30 minutes
- [x] M  Own alarms (once or on chosen weekdays); no choice of sound or vibration
- [x] M  Water in ml: each drink recorded and removable, cup sizes, target from weight, exercise and a hot day or your own number. The hot day is ticked by hand (no weather yet)
- [x] M  Sleep: going to bed and "I'm up", add or fix a night, rating, last 7 days, average, sleep owed, steadiness, goal, work and free wake times, wind-down and wake reminders, and "set alarm in the clock app" on Android. No monthly view yet
- [x] M  New layout (stage 4): Home as a dashboard (what now, next alert, water, sleep, Big 3 and habits, focus and money; Daily Reset on top in the evening), Health tab, "My details" (weight, height, town, office days and hours, wake times, goals, places), switches for what shows on Home. Office days decide which mornings use the working wake time. Places hold names and addresses only; location comes with travel. Browser-tested, NOT tried on a phone
- [x] M  Office and attendance (stage 5): In and Out on Home, the Office screen or the reminder; day types (office, home, half day, leave, holiday, week off); late and left early with a grace time; hours worked less breaks; month view with counts, any day editable; optional reminders at office hours. Leave is the same as a leave day everywhere. No location yet, so In is never suggested on arrival. Attendance is not in the CSV export yet. Browser-tested, NOT tried on a phone
- [x] L  Ringing alarm (stage 6, Android): own alarms and the wake-up reminder ring on the alarm volume and vibrate until Done, Snooze or Skip, over the lock screen, for up to 5 minutes, and are set again after a restart. Small native module in `apps/mobile/modules/reset-alarm`. NOT tried on a phone; iQOO may also need "Show on lock screen" allowed
- [x] M  Walking (stage 7): steps from Health Connect on Android 14 and later once allowed, walks timed or added by hand, distance from stride, daily goal with a suggestion, last 7 days, a Home row and Health card; timed and added walks raise the day's water target. No distance by location, and a step habit does not tick itself yet. Browser-tested and compiled for Android, NOT tried on a phone
- [x] L  Travel by tapping (stage 8): Leaving and Arrived with eight modes, usual and slow-day time from your own trips (an estimate until three), leave-by time and reminder for the office, compare modes, typed distance, bus stop timings, today and 7-day totals, Google Maps link for live traffic, weather from Open-Meteo (rain warning, hot day raises the water target). No location is used. Browser-tested and compiled for Android, NOT tried on a phone
- [x] M  Insights (stage 10): weekly and monthly averages and goal days for water, sleep, steps, travel and work hours, change from the period before, one thing to try, month view with attendance, sleep steadiness, travel by mode and spending by category, patterns between sleep, water, walking and tasks (14 days of both, 5 each side), and the day's steps, travel and work hours in Daily Reset. Browser-tested with made-up data and compiled for Android, NOT tried on a phone; goals are judged against today's targets
- [ ] S  Check on the phone: a short alarm test was reported working on 22 Dec 2026 (notification version). Still to see: the ringing screen when locked, after a restart and after many idle hours, and whether the clock-app button fills in the time

## M2. Money, focus, privacy
- [x] M  Money: add and delete expenses, daily and weekly limits (amber from 85%, never red), by-category totals, optional savings goal. Purchase Pause: 24-hour cooling-off, Need/Want/Impulse tag, budget check, skip / move to goal / buy (buy unlocks after the wait), "kept this month", reminder when the time is up (inbox on web, real notification on phones - not tried on a phone yet). Home Spent tile and Daily Reset show today's spend. Browser-tested
- [x] M  Focus: Just start 5-minute session (pause, keep going, park a thought), session history and parked thoughts. Running session is saved so it survives closing the app. Time counts towards the task (feeds Today lane lengths). Still to do: Focus tile on Daily Reset, held reminders (needs notifications)
- [x] M  Weekly Reset: Monday-to-today summary (done, focus, spent, days closed, energy) with change against last week, biggest blocker with its sample size, one change for next week, up to 3 focus areas, shown on Home all week; Sunday 18:00 reminder and Home card. Fresh Start: offered after 3 days away (and from Settings); parks open tasks, clears missed marks, deletes nothing. Browser-tested, NOT tried on a phone. Not done: Sunday card/reminder only unit-tested (needs a real Sunday), no streaks yet so Fresh Start makes no streak claims
- [x] M  Insights with sample sizes ("pattern, not cause")
- [x] S  App lock (biometrics or device PIN)
- [x] M  Export my data (JSON and CSV). Needed before trusting free-tier Supabase
- [x] M  First-time setup: pick the parts you use, a few questions about those only, reminders in one place. Parts not picked are hidden
- [x] M  Reminders for bills and renewal dates (optional part "Bills & dates"): once, monthly, 3 or 6 months, yearly or every few days; asks before, on the day and daily until Done. Done records the amount in Money (not counted against the daily and weekly limits), Undo removes it. Browser-tested, NOT tried on a phone

## M3. Accounts and sync
- [x] M  Email and password sign-in. Optional account in Settings (sign in, create account, "check your email", sign out). Session kept in secure storage and restored on launch. Signing out never touches local data. Browser-tested with a fake account server (build with `EXPO_PUBLIC_FAKE_AUTH=1`) and then against the real Supabase project (sign-up, reload, sign-out, wrong and right password, duplicate email; the sign-up trigger made the profile row). Confirm email was switched off in Supabase for the beta. NOT yet tried on a phone. Not done: "Forgot password" (needs a reset page in `apps/web` and the redirect URL allowed in Supabase), Google sign-in is the next item. Signing in as a different person on a phone that already has data needs a rule when sync is built
- [ ] M  Google sign-in: built for the phone (browser and back to `reset://auth`; Delete account confirms by signing in with Google again). Needs the Google Cloud and Supabase setup in `supabase/README.md`; NOT tried against Google or on a phone. The computer app has no Google button
- [x] L  Sync: works offline and sends changes when it can; the newest change to a record wins. Covers tasks, skip reasons, focus sessions, parked thoughts, expenses, Purchase Pauses, money settings, daily records, water, Bad Day Mode, leave days, weekly record and onboarding goals. App lock, notification settings, inbox and a running timer stay on the device. A different account on a phone with data has to confirm before anything is mixed. Tested: unit tests (memory and SQLite), migration and access rules on a local Postgres, two pretend phones in the browser, then signed in against the real Supabase project with the real build (first upload, second phone, edits, a delete and an offline spell, checked in the database). NOT yet tried on a phone
- [x] S  Sync status in Settings and on the Account screen (synced, waiting, could not sync, paused), with "Sync now"
- [x] S  "I already have an account" on the first setup screen: signing in brings your data and skips setup. Tested with a fake account server only
- [x] S  Water from two phones on the same day adds up, because each drink is its own record
- [x] M  Delete account from the app, after the password, through a database function (no web server needed). Export is already in the app. Browser-tested with the pretend account; not yet tried with a real one

## M4. Work module (optional, switchable in Settings)
- [x] M  Tasks with Start/Pause/Finish timer. Each stretch of work is kept (synced as settings, not the `time_entries` table), can be added by hand or removed, and "Still working?" is asked after 4 hours. Browser-tested, NOT tried on a phone
- [x] M  Projects, each with an optional line on what it is for (not linked to the weekly goals)
- [x] M  Time report on the Work timer screen: week bars, by project and task, earlier weeks, and a CSV export
- [x] M  Attendance calendar, Leave pauses reminders (built in M1 as Office; streaks do not exist yet)
- [x] M  Work screens matched to the prototype: one Work place with Tasks, Projects, Time and Attendance tabs; status and project filters, search, planned against actual time, a note per day and a list view. Browser-tested, NOT tried on a phone
- [x] M  Other screens matched to the prototype: name in the greeting, recorded time on Day, focus time and a picked day in Daily Reset, "Routines kept" in Insights and Weekly Reset, Daily Reset in Settings, silent reminders switch, two columns on wide windows. Browser-tested; the silent switch needs a phone check
- [x] S  Time report: month view, by week, with earlier months. Browser-tested
- [x] S  "Shrink" on a task's follow-up and last nudge starts a 5-minute session. A phone shows three buttons at most: follow-up is Done, Shrink, Snooze; last nudge is Done, Shrink, Skip. Tried from the in-app list in the browser; the notification buttons themselves need a phone check
- [x] M  Streaks, and Fresh Start with targets that build back up (50% the first week, 75% the next, then full): pick up to 3 habits to carry on, leave and Bad Day Mode pause a streak instead of breaking it. Browser-tested, NOT tried on a phone
- [x] M  Matched more of the prototype: Home order and Bad Day wording, Quick add fields shown at once, Created and Completed on work tasks with "Why?" for missed ones, focus and work time with interruptions on Day, a Wants budget, "Pauses saved you" on Purchase Pause, Bad Day Mode and sync line in the computer side menu, Settings arranged by Modules, Routine, Rituals, Privacy. Browser-tested, NOT tried on a phone

## M5. Desktop
- [x] M  Responsive desktop layout with sidebar (from 900 wide, a side menu replaces the bottom bar). Browser-tested at 1280x800; screens keep their back arrow
- [x] M  Tauri: system notifications, tray, global Quick add shortcut (Ctrl+Alt+K from anywhere, Ctrl+K inside the app). Tested in the built app; the tray menu itself was not clicked
- [x] S  Windows installer build (`npm run build -w @reset/desktop`). The installer has not been run yet; it is unsigned, so Windows may warn

## M6. Private beta
- [x] S  Own signing key: made on 25 Dec 2026, and the phone runs a build signed with it (`docs/signing.md`)
- [ ] M  Android build with EAS free tier, share with friends
- [ ] S  Before any Play Store release: Google also asks for a web page where someone can ask for their account to be deleted
- [ ] S  Before any Play Store release: Google only allows the USE_EXACT_ALARM permission for alarm and calendar apps, so remove it or be ready to justify it
- [ ] S  Before any Play Store release: Google asks for a declaration and a privacy policy for reading steps from Health Connect
- [ ] S  Before any Play Store release: background location and the location foreground service need Google's review
- [x] S  A step habit that ticks itself (chosen on the Walking screen; ticks past days of the last week too). Browser-tested with timed walks, NOT tried with a phone's step count
- [x] S  Distance by location for timed walks (a switch on the Walking screen; a trip takes priority). Browser-tested with a pretend location, NOT tried on a phone
- [x] S  Feedback from testers: a box with Skip after each thing they do, saved with what they were doing, plus what gets opened and finished. Testers send it themselves from Settings, Send feedback (offered weekly). It stays on their device until then. Browser-tested; the box and the phone's share menu are NOT tried on a phone
- [ ] S  Crash notes: the app notes its own errors and Send feedback includes them; a screen that cannot draw offers Try again. Tried in the browser, NOT on a phone. A crash in Android itself, outside the app's code, is not caught
- [ ] S  Weekly "open the app" reminder so the free Supabase project does not pause

## Ideas raised on 22 Dec 2026 (not started, to be chosen)
Suggested order:
1. Office in and out times: built (see M1)
2. Sleep: built (see M1), except the monthly view
3. Weather on Home (a free weather service; needs a town or location)
4. "Time to leave" reminders from travel times set once per place and mode (bus, bike, bicycle); walking kept separately

Later, because each needs more than the app has today:
- Live traffic, bus timings, automatic distance: map or transit service and location permission. Cheaper first step: open the phone's map app with the destination
- Alarms: the ringing alarm is our own Android code, so each Android version needs checking
- Screen time: Android-only usage permission and native code; the phone's Digital Wellbeing already shows it
- Documents, certificates, bills: file storage, encryption and backup need their own design

## Parked ideas
Calendar sync, widgets, wear support, shared goals with a friend, paid plan.
