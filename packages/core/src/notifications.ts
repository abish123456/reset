import { ringsOn, type Alarm } from './alarms';
import { addDays, localDay } from './dates';
import { planLadder } from './escalation';
import { dueOccurrences } from './repeat';
import { DUE_TIME, dueReminders, stillOwed, type Due } from './due';
import { officeReminders, type OfficePlan } from './office';
import { leaveReminder, type TravelPlan } from './travel';
import { STILL_WORKING_SEC } from './work';
import { bedtimeBefore, durationLabel, wakeTimeOn, type SleepSettings } from './sleep';
import { DEFAULT_NOTIFICATION_SETTINGS, type Id, type NotificationSettings, type PurchasePause, type Task } from './types';
import { GLASS_ML, volumeLabel, waterMinutes } from './water';

export type NotifKind = 'reminder' | 'follow-up' | 'last-nudge' | 'ritual' | 'missed' | 'test' | 'pause' | 'weekly' | 'water' | 'bedtime' | 'wake' | 'alarm' | 'office-in' | 'office-out' | 'leave' | 'work' | 'due';
/** Where tapping an inbox item should take you. */
export type NotifTarget = 'today' | 'reset' | 'money' | 'weekly' | 'water' | 'sleep' | 'office' | 'travel' | 'work' | 'due' | 'none';

/** How a reminder or alarm can be answered. "shrink" starts a short go at a task instead of the whole thing. */
export type Answer = 'confirm' | 'snooze' | 'skip' | 'shrink';

/** How long "Shrink" asks for. */
export const SHRINK_MIN = 5;

/** What "confirm" is called for each kind, or null if it has nothing to answer. */
export function confirmLabel(kind: NotifKind): string | null {
  if (kind === 'water') return 'I drank it';
  if (kind === 'bedtime') return 'Going to bed';
  if (kind === 'wake') return "I'm up";
  if (kind === 'office-in') return "I'm in";
  if (kind === 'office-out') return "I'm out";
  if (kind === 'leave') return "I'm leaving";
  if (kind === 'reminder' || kind === 'follow-up' || kind === 'last-nudge' || kind === 'alarm' || kind === 'due') return 'Done';
  return null;
}

/**
 * The buttons on the notification itself. A phone shows three at most, so a task's later
 * nudges swap one for "Shrink": Skip goes first, then Snooze, once it is the last nudge.
 */
export function notificationButtons(kind: NotifKind): Answer[] {
  if (!confirmLabel(kind)) return [];
  if (kind === 'follow-up') return ['confirm', 'shrink', 'snooze'];
  if (kind === 'last-nudge') return ['confirm', 'shrink', 'skip'];
  return ['confirm', 'snooze', 'skip'];
}

/** Which part of the app a notification came from. */
export function moduleLabel(kind: NotifKind): string {
  if (kind === 'water') return 'Water';
  if (kind === 'bedtime' || kind === 'wake') return 'Sleep';
  if (kind === 'alarm') return 'My alarm';
  if (kind === 'office-in' || kind === 'office-out') return 'Office';
  if (kind === 'leave') return 'Travel';
  if (kind === 'pause') return 'Money';
  if (kind === 'work') return 'Work';
  if (kind === 'due') return 'Bills & dates';
  if (kind === 'ritual' || kind === 'weekly') return 'Review';
  return 'Tasks';
}

/** One notification we have asked the phone to show at a given time. */
export interface PlannedNotification {
  /** Stable, so the same plan never creates a duplicate. */
  key: string;
  at: string; // ISO
  kind: NotifKind;
  title: string;
  body: string;
  taskId: Id | null;
  /** How long "Snooze" waits, when it differs from the usual setting. */
  snoozeMin?: number;
}

export interface InboxItem {
  id: string;
  kind: NotifKind;
  title: string;
  body: string;
  at: string; // ISO
  unread: boolean;
  taskId: Id | null;
  go: NotifTarget;
}

export const DAILY_RESET_HOUR = 21;
export const MAX_SCHEDULED = 60;
export const MAX_INBOX = 100;
export const SNOOZE_MIN = 10;

export function mergeSettings(saved: Partial<NotificationSettings> | null | undefined): NotificationSettings {
  return { ...DEFAULT_NOTIFICATION_SETTINGS, ...(saved ?? {}) };
}

/** Local date and "HH:MM" to a Date. */
export function atTime(day: string, hhmm: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = hhmm.split(':').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, h ?? 0, min ?? 0, 0, 0);
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

function inQuiet(t: Date, s: NotificationSettings): boolean {
  if (!s.quietHours) return false;
  const now = t.getHours() * 60 + t.getMinutes();
  const from = minutes(s.quietFrom);
  const to = minutes(s.quietTo);
  return from <= to ? now >= from && now < to : now >= from || now < to;
}

/** The next time quiet hours end, at or after `t`. */
function quietEnd(t: Date, s: NotificationSettings): Date {
  const [h, m] = s.quietTo.split(':').map(Number);
  const end = new Date(t.getFullYear(), t.getMonth(), t.getDate(), h ?? 0, m ?? 0, 0, 0);
  if (end.getTime() <= t.getTime()) end.setDate(end.getDate() + 1);
  return end;
}

export interface PlanContext {
  now: Date;
  settings: NotificationSettings;
  badDay: boolean;
  /** YYYY-MM-DD days with no reminders and nothing counted as missed. */
  leaveDays: string[];
  /** Non-urgent reminders wait until this time. */
  focusUntil: Date | null;
  /** Today's Daily Reset is done, so no evening nudge. */
  dayClosed: boolean;
  /** This week's Weekly Reset is done, so no Sunday nudge. */
  weekClosed?: boolean;
  /** What has been drunk today, so water reminders can space themselves and stop at the target. */
  water?: { drunkMl: number; targetMl: number; cupMl: number; lastDrinkAt: string | null };
  /** The person's own alarms. */
  alarms?: Alarm[];
  sleep?: { settings: SleepSettings; inBed: boolean; lastWakeDay: string | null; officeDays?: number[]; restDays?: string[] };
  office?: OfficePlan;
  travel?: TravelPlan;
  /** The work timer, if one is running: asked about once, hours in, in case it was forgotten. */
  working?: { title: string; startedAt: string } | null;
  /** Bills and renewals. */
  dues?: Due[];
  /** Reminders already answered, as `answeredId` values, so they are not sent again. */
  answered?: string[];
}

/** One particular showing of a reminder: the same reminder moved to another time counts as new. */
export const answeredId = (p: Pick<PlannedNotification, 'key' | 'at'>) => `${p.key}@${p.at}`;

/** Alarms and sleep reminders are planned a week ahead: they must not depend on the app being opened. */
export const ALARM_DAYS = 7;

/** Habits and water are planned this many days ahead, so they still arrive if the app is not opened for a day. */
export const DAYS_AHEAD = 3;

/**
 * When a reminder planned for `at` should really arrive. Quiet hours and focus sessions
 * hold it back: it moves to the moment they end.
 */
export function deliveryTime(at: Date, ctx: Pick<PlanContext, 'settings' | 'focusUntil'>): Date {
  let t = at;
  if (ctx.settings.holdDuringFocus && ctx.focusUntil && t.getTime() < ctx.focusUntil.getTime()) t = ctx.focusUntil;
  if (inQuiet(t, ctx.settings)) t = quietEnd(t, ctx.settings);
  return t;
}

function wording(kind: NotifKind, task: Task): { title: string; body: string } {
  if (kind === 'follow-up') return { title: task.title, body: 'Still on for this? Do it, or shrink it to 5 minutes.' };
  if (kind === 'last-nudge') return { title: task.title, body: 'Last nudge for now. Even a 2-minute version counts.' };
  return { title: task.title, body: task.estimateMin ? `It is time. About ${task.estimateMin} min planned.` : 'It is time to start.' };
}

const isOpen = (t: Task) => t.status !== 'done' && !t.parked;

/**
 * Everything the phone should be told to show from now on: the reminder ladder for tasks
 * that have a start time (today and tomorrow), plus the evening Daily Reset nudge.
 * In Bad Day Mode only essential tasks remind you.
 */
export function planNotifications(tasks: Task[], ctx: PlanContext, extras: PlannedNotification[] = []): PlannedNotification[] {
  const { now, settings } = ctx;
  if (!settings.enabled) return [];
  const today = localDay(now);
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i));
  const out: PlannedNotification[] = [];
  // Tomorrow's habits do not exist yet. Add them as they will be, with the same ids.
  let all = tasks;
  for (const day of days.slice(1)) all = [...all, ...dueOccurrences(all, day)];

  for (const [i, day] of days.entries()) {
    if (ctx.leaveDays.includes(day)) continue;
    // One-off tasks and the evening nudges are planned for today and tomorrow only.
    const near = i < 2;

    if (settings.water && !(i === 0 && ctx.badDay)) {
      const seen = new Set<number>();
      const end = atTime(day, settings.waterTo);
      const w = ctx.water ?? { drunkMl: 0, targetMl: 8 * GLASS_ML, cupMl: GLASS_ML, lastDrinkAt: null };
      const last = i === 0 && w.lastDrinkAt ? new Date(w.lastDrinkAt) : null;
      const times = waterMinutes({
        from: minutes(settings.waterFrom), to: minutes(settings.waterTo), everyHours: settings.waterEveryHours,
        targetMl: w.targetMl, drunkMl: i === 0 ? w.drunkMl : 0, cupMl: w.cupMl,
        lastDrinkMin: last ? last.getHours() * 60 + last.getMinutes() : null,
      });
      for (const m of times) {
        const hhmm = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
        const planned = atTime(day, hhmm);
        if (planned.getTime() <= now.getTime()) continue;
        const at = deliveryTime(planned, ctx);
        // Water at midnight helps nobody: one held past the last time is dropped, not moved to the next day.
        if (at.getTime() > end.getTime() || seen.has(at.getTime())) continue;
        seen.add(at.getTime());
        const body = i === 0 && ctx.water ? `${volumeLabel(w.drunkMl)} of ${volumeLabel(w.targetMl)} so far today.` : 'A few sips count.';
        out.push({ key: `water:${day}:${hhmm}`, at: at.toISOString(), kind: 'water', taskId: null, title: 'Time for some water', body });
      }
    }

    if (settings.reminders) {
      const steps = planLadder(settings).filter((s) => s.notify);
      for (const t of all) {
        if (!isOpen(t) || !t.startTime || t.dueDate !== day || (!near && !t.repeat)) continue;
        if (ctx.badDay && day === today && !t.essential) continue;
        const start = atTime(day, t.startTime);
        const seen = new Set<number>();
        for (const step of steps) {
          // Once it is started there is nothing to chase.
          if (t.status === 'progress' && step.step !== 'reminder') continue;
          const planned = new Date(start.getTime() + step.offsetMin * 60_000);
          if (planned.getTime() <= now.getTime()) continue;
          const at = deliveryTime(planned, ctx);
          // Steps held back to the same moment collapse into one, so waking up is not a pile of alerts.
          if (seen.has(at.getTime())) continue;
          seen.add(at.getTime());
          out.push({ key: `${t.id}:${step.step}:${day}`, at: at.toISOString(), kind: step.step as NotifKind, taskId: t.id, ...wording(step.step as NotifKind, t) });
        }
      }
    }

    if (near && settings.dailyReset && !(day === today && ctx.dayClosed)) {
      const at = deliveryTime(atTime(day, `${String(DAILY_RESET_HOUR).padStart(2, '0')}:00`), ctx);
      if (at.getTime() > now.getTime()) {
        out.push({ key: `ritual:${day}`, at: at.toISOString(), kind: 'ritual', taskId: null, title: 'Daily Reset is ready', body: 'About 2 minutes. Close the day when you are ready.' });
      }
    }

    if (near && settings.weeklyReset && !ctx.weekClosed && new Date(day + 'T12:00:00').getDay() === 0) {
      const at = deliveryTime(atTime(day, '18:00'), ctx);
      if (at.getTime() > now.getTime()) {
        out.push({ key: `weekly:${day}`, at: at.toISOString(), kind: 'weekly', taskId: null, title: 'Weekly Reset is ready', body: 'See your week in short and pick one change. About 3 minutes.' });
      }
    }
  }

  // Water and habits are planned only a few days ahead, so say so before they run out.
  const runsOut = out.some((o) => o.kind === 'water' || (o.taskId !== null && !!all.find((t) => t.id === o.taskId)?.repeat));
  if (runsOut) {
    const day = addDays(today, DAYS_AHEAD);
    const at = deliveryTime(atTime(day, '10:00'), ctx);
    out.push({ key: `comeback:${day}`, at: at.toISOString(), kind: 'ritual', taskId: null, title: 'Open RE:SET to keep your reminders coming', body: 'It has not been opened for a few days.' });
  }

  if (ctx.working) {
    const asked = new Date(Date.parse(ctx.working.startedAt) + STILL_WORKING_SEC * 1000);
    if (asked.getTime() > now.getTime()) {
      out.push({ key: `working:${ctx.working.startedAt}`, at: deliveryTime(asked, ctx).toISOString(), kind: 'work', taskId: null, title: 'Still working?', body: `The timer for ${ctx.working.title} is running.` });
    }
  }

  // Bills do not pause for leave or a bad day. A snooze for one already paid is dropped below.
  for (const d of ctx.dues ?? []) {
    for (const r of dueReminders(d, today)) {
      const planned = atTime(r.day, DUE_TIME);
      if (planned.getTime() <= now.getTime()) continue;
      // A day: "Snooze" on a bill means ask again tomorrow.
      out.push({ key: r.key, at: deliveryTime(planned, ctx).toISOString(), kind: 'due', taskId: null, title: r.title, body: r.body, snoozeMin: 24 * 60 });
    }
  }

  out.push(...alarmAndSleepPlan(ctx));

  for (const e of extras) {
    if (e.kind === 'due' && !stillOwed(e.key, ctx.dues ?? [])) continue;
    if (new Date(e.at).getTime() > now.getTime() && !out.some((o) => o.key === e.key)) out.push(e);
  }
  const answered = new Set(ctx.answered ?? []);
  return out.filter((p) => !answered.has(answeredId(p))).sort((a, b) => a.at.localeCompare(b.at) || a.key.localeCompare(b.key)).slice(0, MAX_SCHEDULED);
}

/**
 * Alarms the person set and their sleep times. These arrive at exactly the chosen moment:
 * quiet hours, focus sessions, leave days and Bad Day Mode do not move or silence them.
 */
function alarmAndSleepPlan(ctx: PlanContext): PlannedNotification[] {
  const { now, sleep } = ctx;
  const today = localDay(now);
  const out: PlannedNotification[] = [];
  const add = (p: Omit<PlannedNotification, 'at' | 'taskId'>, at: Date) => {
    if (at.getTime() > now.getTime()) out.push({ ...p, at: at.toISOString(), taskId: null });
  };
  for (let i = 0; i < ALARM_DAYS; i++) {
    const day = addDays(today, i);
    for (const a of ctx.alarms ?? []) {
      if (ringsOn(a, day)) add({ key: `alarm:${a.id}:${day}`, kind: 'alarm', title: a.label.trim() || 'Alarm', body: `Set for ${a.time}.`, snoozeMin: a.snoozeMin }, atTime(day, a.time));
    }
    if (ctx.office) {
      for (const r of officeReminders(day, ctx.office, ctx.leaveDays)) add({ key: r.key, kind: r.kind, title: r.title, body: r.body }, atTime(day, r.time));
    }
    if (ctx.travel) {
      const r = leaveReminder(day, ctx.travel, ctx.leaveDays, (iso) => localDay(new Date(iso)));
      if (r) add({ key: r.key, kind: 'leave', title: r.title, body: r.body }, atTime(day, r.time));
    }
    if (!sleep) continue;
    const s = sleep.settings;
    if (s.wakeReminder && sleep.lastWakeDay !== day) {
      add({ key: `wake:${day}`, kind: 'wake', title: 'Good morning', body: 'Tap when you are up.' }, atTime(day, wakeTimeOn(day, s, sleep.restDays ?? ctx.leaveDays, sleep.officeDays)));
    }
    // The reminder on this evening is for waking the next day.
    if (s.bedReminder && !(i === 0 && sleep.inBed)) {
      const bed = bedtimeBefore(addDays(day, 1), s, sleep.restDays ?? ctx.leaveDays, sleep.officeDays);
      add({ key: `bed:${day}`, kind: 'bedtime', title: 'Time to wind down', body: `Bed by ${clockLabel(bed.toISOString())} for ${durationLabel(s.goalMin)} of sleep.` }, new Date(bed.getTime() - s.windDownMin * 60_000));
    }
  }
  return out;
}

/** One reminder per waiting Purchase Pause, for when its 24 hours are up (held back by quiet hours like the rest). */
export function pauseReminders(pauses: PurchasePause[], ctx: PlanContext): PlannedNotification[] {
  if (!ctx.settings.enabled || !ctx.settings.purchasePause) return [];
  return pauses
    .filter((p) => p.status === 'waiting')
    .map((p) => ({
      key: `pause:${p.id}`,
      at: deliveryTime(new Date(p.endsAt), ctx).toISOString(),
      kind: 'pause' as const,
      taskId: null,
      title: 'Cooling off is over',
      body: `Still want ${p.title}? Decide when you are ready.`,
    }));
}

/** "Later" for any reminder. One that has not arrived yet moves on from its own time. */
export function snoozeAgain(p: PlannedNotification, now: Date, min: number): PlannedNotification {
  const at = new Date(Math.max(now.getTime(), Date.parse(p.at) || 0) + min * 60_000);
  const base = p.key.startsWith('snooze:') ? p.key.slice(7).replace(/:\d+$/, '') : p.key;
  return { ...p, key: `snooze:${base}:${at.getTime()}`, at: at.toISOString() };
}

/** A "remind me again in 10 minutes" for one task. */
export function snoozeNotification(task: Task, now: Date, min = SNOOZE_MIN): PlannedNotification {
  const at = new Date(now.getTime() + min * 60_000);
  return { key: `snooze:${task.id}:${at.getTime()}`, at: at.toISOString(), kind: 'follow-up', taskId: task.id, title: task.title, body: 'Snoozed reminder. Do it, or shrink it to 5 minutes.' };
}

/**
 * Tasks with a start time whose whole ladder has passed without being done or started.
 * They are marked missed quietly. Leave days never count, and in Bad Day Mode only essentials do.
 */
export function overdueIds(tasks: Task[], ctx: Pick<PlanContext, 'now' | 'settings' | 'badDay' | 'leaveDays'>): Id[] {
  const today = localDay(ctx.now);
  if (ctx.leaveDays.includes(today)) return [];
  const missedStep = planLadder(ctx.settings).find((s) => s.step === 'missed');
  const wait = (missedStep?.offsetMin ?? 60) * 60_000;
  return tasks
    .filter((t) => t.dueDate === today && !!t.startTime && isOpen(t) && t.status !== 'progress' && !t.missed)
    .filter((t) => !ctx.badDay || t.essential)
    .filter((t) => atTime(today, t.startTime!).getTime() + wait <= ctx.now.getTime())
    .map((t) => t.id);
}

// ---------- inbox ----------

/** The inbox line a notification belongs to. */
export const inboxId = (p: Pick<PlannedNotification, 'key' | 'kind' | 'at'>) => (p.kind === 'water' ? `water:${localDay(new Date(p.at))}` : p.key);

/** Planned notifications whose time has passed become inbox items. Returns what is still waiting. */
export function flushDue(inbox: InboxItem[], plan: PlannedNotification[], now: Date): { inbox: InboxItem[]; waiting: PlannedNotification[]; changed: boolean } {
  const due = plan.filter((p) => new Date(p.at).getTime() <= now.getTime());
  const waiting = plan.filter((p) => new Date(p.at).getTime() > now.getTime());
  const fresh = due.filter((p) => !inbox.some((i) => i.id === p.key));
  if (fresh.length === 0) return { inbox, waiting, changed: false };
  let next = inbox;
  let changed = false;
  for (const p of [...fresh].sort((a, b) => a.at.localeCompare(b.at))) {
    // Water keeps one line a day in the inbox, the latest, so it never buries everything else.
    const id = inboxId(p);
    if (p.kind === 'water' && next.some((i) => i.id === id && i.at >= p.at)) continue;
    const go: NotifTarget = p.key.startsWith('comeback:') ? 'none' : p.kind === 'work' ? 'work' : p.kind === 'due' ? 'due' : p.kind === 'ritual' ? 'reset' : p.kind === 'pause' ? 'money' : p.kind === 'weekly' ? 'weekly' : p.kind === 'water' ? 'water' : p.kind === 'bedtime' || p.kind === 'wake' ? 'sleep' : p.kind === 'office-in' || p.kind === 'office-out' ? 'office' : p.kind === 'leave' ? 'travel' : p.kind === 'alarm' ? 'none' : 'today';
    next = [...next.filter((i) => i.id !== id), { id, kind: p.kind, title: p.title, body: p.body, at: p.at, unread: true, taskId: p.taskId, go }];
    changed = true;
  }
  return { inbox: changed ? [...next].sort((a, b) => a.at.localeCompare(b.at)).slice(-MAX_INBOX) : inbox, waiting, changed };
}

/** One quiet summary per day, updated as more things are marked missed. */
export function upsertMissedSummary(inbox: InboxItem[], titles: string[], now: Date): InboxItem[] {
  if (titles.length === 0) return inbox;
  const id = `missed:${localDay(now)}`;
  const n = titles.length;
  const item: InboxItem = {
    id, kind: 'missed', at: now.toISOString(), taskId: null, go: 'reset',
    title: n === 1 ? '1 item missed today' : `${n} items missed today`,
    body: `${titles.join(', ')}. Review ${n === 1 ? 'it' : 'them'} in your Daily Reset.`,
    unread: !inbox.some((i) => i.id === id && !i.unread && i.title === (n === 1 ? '1 item missed today' : `${n} items missed today`)),
  };
  return [...inbox.filter((i) => i.id !== id), item].sort((a, b) => a.at.localeCompare(b.at)).slice(-MAX_INBOX);
}

export const unreadCount = (inbox: InboxItem[]) => inbox.filter((i) => i.unread).length;
export const markRead = (inbox: InboxItem[], id: string): InboxItem[] => inbox.map((i) => (i.id === id ? { ...i, unread: false } : i));
export const markAllRead = (inbox: InboxItem[]): InboxItem[] => inbox.map((i) => ({ ...i, unread: false }));

export interface InboxGroup {
  label: 'Today' | 'Yesterday' | 'Earlier';
  items: InboxItem[];
}

/** Newest first, grouped like the prototype. Empty groups are left out. */
export function groupInbox(inbox: InboxItem[], today: string): InboxGroup[] {
  const yesterday = addDays(today, -1);
  const groups: InboxGroup[] = [{ label: 'Today', items: [] }, { label: 'Yesterday', items: [] }, { label: 'Earlier', items: [] }];
  for (const i of [...inbox].sort((a, b) => b.at.localeCompare(a.at))) {
    const day = localDay(new Date(i.at));
    groups[day === today ? 0 : day === yesterday ? 1 : 2]!.items.push(i);
  }
  return groups.filter((g) => g.items.length > 0);
}

export function clockLabel(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
