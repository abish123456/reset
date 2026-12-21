# RE:SET clickable prototype

Open `index.html` in a browser (double-click it). No install and no network needed.

- **Mobile / Desktop** switch at the top changes between the phone app and the Tauri-style desktop app.
- **Jump to screen** lists every screen: sign in, onboarding, Home (and Bad Day Mode), Today, Tasks, Quick add, reminder ladder, Why skip, Daily Reset (2 steps and "day closed"), Weekly Reset, Fresh Start, Focus hub, Focus session, Money, Purchase Pause, Insights, Settings.
- **Reset demo data** restores the starting state.
- Desktop shortcuts: `Ctrl K` opens Quick add, `Esc` closes a dialog.

What actually works: ticking tasks, Quick add parsing ("chai 20", "auto 150 cash"), adding tasks, water counter, Bad Day Mode, Why skip (feeds the Insights bars), Daily Reset choices (park, drop, tomorrow), Weekly Reset choices, Fresh Start parking, a running focus timer with park-a-thought, Purchase Pause cooling-off timer and decisions.

Prototype only: nothing is saved between reloads and there is no real sign-in.

Files: `styles.css` (design tokens copied from the Figma file), `screens.js` (every screen), `app.js` (state, shells, actions).

## Notifications and Work module (added)

- **Notifications**: inbox (bell on Home, or sidebar on desktop) and settings (Settings → Notifications). Reminder ladder, quiet hours, per-kind switches, "Send test reminder".
- **Work module** (optional: switch on or off in Settings → Modules; one "Work" item in the desktop sidebar; Tasks, Projects, Time and Attendance are sub-tabs inside it), based on the TaskFlow reference but in RE:SET's calm style:
  - **Tasks**: Pending / In progress / Paused / Completed / Parked filters, project filter, search, **Start / Pause / Resume / Done** with a live clock per task (only one clock at a time), active work time, created and completed dates. Add task sheet has an optional "2-minute version".
  - **Projects**: each project belongs to one of your goals, with progress and tracked time. Add project and open its tasks.
  - **Time reports**: tracked time for the week, plan vs reality note, expandable by project. Time from the live clock rolls into the totals.
  - **Attendance and leaves**: Office / WFH / Leave / Half-day calendar and table, log status sheet. Marking today as Leave pauses streaks and reminders.
- All of it is under "Work module" in the Jump menu. Code is in `work.js`.
