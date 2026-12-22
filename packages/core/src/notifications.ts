import { addDays, localDay } from './dates';
import { planLadder } from './escalation';
import { DEFAULT_NOTIFICATION_SETTINGS, type Id, type NotificationSettings, type PurchasePause, type Task } from './types';

export type NotifKind = 'reminder' | 'follow-up' | 'last-nudge' | 'ritual' | 'missed' | 'test' | 'pause' | 'weekly';
/** Where tapping an inbox item should take you. */
export type NotifTarget = 'today' | 'reset' | 'money' | 'weekly' | 'none';

/** One notification we have asked the phone to show at a given time. */
export interface PlannedNotification {
  /** Stable, so the same plan never creates a duplicate. */
  key: string;
  at: string; // ISO
  kind: NotifKind;
  title: string;
  body: string;
  taskId: Id | null;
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
}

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
  if (kind === 'follow-up') return { title: task.title, body: 'Still on for this? Do it, shrink it to 5 minutes, or tell us why not.' };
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
  const days = [today, addDays(today, 1)];
  const out: PlannedNotification[] = [];

  for (const day of days) {
    if (ctx.leaveDays.includes(day)) continue;

    if (settings.reminders) {
      const steps = planLadder(settings).filter((s) => s.notify);
      for (const t of tasks) {
        if (!isOpen(t) || !t.startTime || t.dueDate !== day) continue;
        if (ctx.badDay && day === today && !t.essential) continue;
        const start = atTime(day, t.startTime);
        const seen = new Set<number>();
        for (const step of steps) {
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

    if (settings.dailyReset && !(day === today && ctx.dayClosed)) {
      const at = deliveryTime(atTime(day, `${String(DAILY_RESET_HOUR).padStart(2, '0')}:00`), ctx);
      if (at.getTime() > now.getTime()) {
        out.push({ key: `ritual:${day}`, at: at.toISOString(), kind: 'ritual', taskId: null, title: 'Daily Reset is ready', body: 'About 2 minutes. Close the day when you are ready.' });
      }
    }

    if (settings.weeklyReset && !ctx.weekClosed && new Date(day + 'T12:00:00').getDay() === 0) {
      const at = deliveryTime(atTime(day, '18:00'), ctx);
      if (at.getTime() > now.getTime()) {
        out.push({ key: `weekly:${day}`, at: at.toISOString(), kind: 'weekly', taskId: null, title: 'Weekly Reset is ready', body: 'See your week in short and pick one change. About 3 minutes.' });
      }
    }
  }

  for (const e of extras) {
    if (new Date(e.at).getTime() > now.getTime() && !out.some((o) => o.key === e.key)) out.push(e);
  }
  return out.sort((a, b) => a.at.localeCompare(b.at) || a.key.localeCompare(b.key)).slice(0, MAX_SCHEDULED);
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

/** A "remind me again in 10 minutes" for one task. */
export function snoozeNotification(task: Task, now: Date, min = SNOOZE_MIN): PlannedNotification {
  const at = new Date(now.getTime() + min * 60_000);
  return { key: `snooze:${task.id}:${at.getTime()}`, at: at.toISOString(), kind: 'follow-up', taskId: task.id, title: task.title, body: 'Snoozed reminder. Do it, shrink it, or tell us why not.' };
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

/** Planned notifications whose time has passed become inbox items. Returns what is still waiting. */
export function flushDue(inbox: InboxItem[], plan: PlannedNotification[], now: Date): { inbox: InboxItem[]; waiting: PlannedNotification[]; changed: boolean } {
  const due = plan.filter((p) => new Date(p.at).getTime() <= now.getTime());
  const waiting = plan.filter((p) => new Date(p.at).getTime() > now.getTime());
  const fresh = due.filter((p) => !inbox.some((i) => i.id === p.key));
  if (fresh.length === 0) return { inbox, waiting, changed: false };
  const items: InboxItem[] = fresh.map((p) => ({
    id: p.key, kind: p.kind, title: p.title, body: p.body, at: p.at, unread: true, taskId: p.taskId, go: p.kind === 'ritual' ? 'reset' : p.kind === 'pause' ? 'money' : p.kind === 'weekly' ? 'weekly' : 'today',
  }));
  return { inbox: [...inbox, ...items].sort((a, b) => a.at.localeCompare(b.at)).slice(-MAX_INBOX), waiting, changed: true };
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
