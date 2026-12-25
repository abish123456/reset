import type { DayRecord } from './dailyReset';
import { addDays, daysBetween, localDay } from './dates';
import { weekStart, isBillExpense } from './money';
import { activeSeries } from './repeat';
import { park } from './taskOps';
import type { Expense, FocusSession, Id, SkipReason, SkipRecord, Task } from './types';

export const WEEKLY_HOUR = 18;
/** Days away from the app before Fresh Start is offered. */
export const FRESH_START_DAYS = 3;
export const MAX_WEEK_GOALS = 3;
export const WEEKLY_GOALS = ['Focus and work', 'Money', 'Health and energy', 'Study and reading', 'Sleep and routine'] as const;

export interface WeekTotals {
  done: number;
  skipped: number;
  focusMin: number;
}

export interface WeekSummary extends WeekTotals {
  start: string; // Monday
  end: string; // today, or Sunday for a past week
  /** Days in the review so far, 1 to 7. */
  days: number;
  prev: WeekTotals;
  spent: number;
  /** Days closed with Daily Reset. */
  closedDays: number;
  avgEnergy: number | null;
  blocker: { reason: SkipReason; count: number } | null;
  /** The task skipped most often this week, when it was skipped at least twice. */
  repeatSkip: { title: string; count: number } | null;
}

const inRange = (iso: string | null, from: string, to: string) => {
  if (!iso) return false;
  const d = localDay(new Date(iso));
  return d >= from && d <= to;
};

function totals(input: { tasks: Task[]; skips: SkipRecord[]; focus: FocusSession[] }, from: string, to: string): WeekTotals {
  return {
    done: input.tasks.filter((t) => t.status === 'done' && inRange(t.completedAt, from, to)).length,
    skipped: input.skips.filter((r) => inRange(r.createdAt, from, to)).length,
    focusMin: input.focus.filter((f) => inRange(f.startedAt, from, to)).reduce((n, f) => n + f.minutes, 0),
  };
}

/** The review covers Monday to today. Last week is the full Monday to Sunday before it. */
export function weekSummary(input: {
  tasks: Task[]; skips: SkipRecord[]; focus: FocusSession[]; expenses: Expense[]; records: DayRecord[]; today: string;
}): WeekSummary {
  const start = weekStart(input.today);
  const end = input.today;
  const prevStart = addDays(start, -7);
  const week = totals(input, start, end);

  const inWeek = input.skips.filter((r) => inRange(r.createdAt, start, end));
  const byReason = new Map<SkipReason, number>();
  for (const r of inWeek) byReason.set(r.reason, (byReason.get(r.reason) ?? 0) + 1);
  const topReason = [...byReason.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];

  const byTask = new Map<string, number>();
  // A habit has one record per day, so its skips are counted by series.
  const seriesOf = new Map(input.tasks.map((t) => [t.id, t.seriesId ?? t.id]));
  for (const r of inWeek) {
    if (!r.taskId) continue;
    const key = seriesOf.get(r.taskId) ?? r.taskId;
    byTask.set(key, (byTask.get(key) ?? 0) + 1);
  }
  const topTask = [...byTask.entries()].sort((a, b) => b[1] - a[1])[0];
  const task = topTask ? input.tasks.find((t) => (t.seriesId ?? t.id) === topTask[0]) : undefined;

  const recs = input.records.filter((r) => r.day >= start && r.day <= end);
  const energies = recs.map((r) => r.energy).filter((e): e is NonNullable<DayRecord['energy']> => e !== null);

  return {
    start, end, days: daysBetween(start, end) + 1,
    ...week,
    prev: totals(input, prevStart, addDays(start, -1)),
    spent: Math.round(input.expenses.filter((e) => !isBillExpense(e) && e.day >= start && e.day <= end).reduce((n, e) => n + e.amount, 0) * 100) / 100,
    closedDays: recs.length,
    avgEnergy: energies.length ? Math.round((energies.reduce((n, e) => n + e, 0) / energies.length) * 10) / 10 : null,
    blocker: topReason ? { reason: topReason[0], count: topReason[1] } : null,
    repeatSkip: task && topTask && topTask[1] >= 2 ? { title: task.title, count: topTask[1] } : null,
  };
}

/** "21 to 27 December" or "28 Dec to 3 Jan" */
export function rangeLabel(start: string, end: string): string {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const [, m1, d1] = start.split('-').map(Number);
  const [, m2, d2] = end.split('-').map(Number);
  if (start === end) return `${d1} ${MONTHS[m1! - 1]}`;
  if (m1 === m2) return `${d1} to ${d2} ${MONTHS[m2! - 1]}`;
  return `${d1} ${MONTHS[m1! - 1]!.slice(0, 3)} to ${d2} ${MONTHS[m2! - 1]!.slice(0, 3)}`;
}

/** "+2 vs last week", "same as last week", "-1 vs last week". Says nothing when there is no earlier data. */
export function deltaLabel(now: number, before: number, unit = ''): string | null {
  if (now === 0 && before === 0) return null;
  const d = now - before;
  if (d === 0) return 'same as last week';
  return `${d > 0 ? '+' : '-'}${Math.abs(d)}${unit} vs last week`;
}

const TIPS: Partial<Record<SkipReason, string>> = {
  Tired: 'Tired days shrink what is possible. Plan the hard thing early, and have a smaller version ready.',
  Busy: 'Busy days squeeze long tasks first. Fewer things per day tends to help more than more discipline.',
  Forgot: 'Forgotten things usually have no start time. A time and a reminder fix most of it.',
  'Not in the mood': 'Starting is the hard part. A 5-minute start often changes the mood.',
  Unwell: 'Being unwell is a good reason. Leave days and Bad Day Mode exist for this.',
  'Plans changed': 'Plans change. Leaving some room in the day keeps the rest of it intact.',
};
export const blockerTip = (r: SkipReason): string => TIPS[r] ?? 'This reason came up most often. A pattern, not a verdict.';

export interface WeeklyChange { id: string; label: string }

/** "One change for next week": small, chosen from what got in the way. Always includes "keep it as it is". */
export function changeOptions(s: Pick<WeekSummary, 'blocker' | 'repeatSkip'>): WeeklyChange[] {
  const out: WeeklyChange[] = [];
  if (s.repeatSkip) out.push({ id: 'shrink-repeat', label: `Do the smallest version of “${s.repeatSkip.title}”` });
  switch (s.blocker?.reason) {
    case 'Tired': out.push({ id: 'morning', label: 'Plan the hardest task before noon' }, { id: 'smallest', label: 'Give each big task a 2-minute version' }); break;
    case 'Busy': out.push({ id: 'max3', label: 'Plan at most 3 things a day' }, { id: 'protect', label: 'Protect one focus block each morning' }); break;
    case 'Forgot': out.push({ id: 'times', label: 'Give every task a start time' }); break;
    case 'Not in the mood': out.push({ id: 'five', label: 'Start every day with a 5-minute focus' }); break;
    default: out.push({ id: 'five', label: 'Start every day with a 5-minute focus' });
  }
  out.push({ id: 'keep', label: 'Keep it as it is' });
  const seen = new Set<string>();
  return out.filter((o) => (seen.has(o.id) ? false : (seen.add(o.id), true))).slice(0, 4);
}

/** Pick or unpick a goal. A fourth pick drops the oldest, so the list never gets stuck at 3. */
export function toggleGoal(goals: string[], g: string): string[] {
  if (goals.includes(g)) return goals.filter((x) => x !== g);
  const next = [...goals, g];
  return next.length > MAX_WEEK_GOALS ? next.slice(next.length - MAX_WEEK_GOALS) : next;
}

/** What is saved when a Weekly Reset is finished. */
export interface WeeklyRecord {
  /** Monday of the week that was reviewed. */
  weekStart: string;
  doneAt: string; // ISO
  change: WeeklyChange | null;
  goals: string[];
  /** Last day the change and goals are shown on Home (the Sunday of next week). */
  activeUntil: string;
}

export function finishWeekly(summary: Pick<WeekSummary, 'start'>, change: WeeklyChange | null, goals: string[], now: Date): WeeklyRecord {
  // Shown through the end of the week that follows the one reviewed.
  return { weekStart: summary.start, doneAt: now.toISOString(), change, goals: goals.slice(0, MAX_WEEK_GOALS), activeUntil: addDays(summary.start, 13) };
}

/** Sunday from 18:00 is when the review is due. Done already this week means it is not. */
export function weeklyDue(now: Date, latest: WeeklyRecord | null): boolean {
  const today = localDay(now);
  if (latest && latest.weekStart === weekStart(today)) return false;
  return now.getDay() === 0 && now.getHours() >= WEEKLY_HOUR;
}

/** Whether the change and goals from the last Weekly Reset should show on Home today. */
export const weeklyActive = (r: WeeklyRecord | null, today: string): boolean => !!r && today >= localDay(new Date(r.doneAt)) && today <= r.activeUntil;

// ---------- Fresh Start ----------

/** Whole days since the app was last opened. 0 when it never was. */
export const quietDays = (lastOpened: string | null, today: string): number => (lastOpened ? Math.max(0, daysBetween(lastOpened, today)) : 0);
export const shouldOfferFreshStart = (days: number): boolean => days >= FRESH_START_DAYS;

/**
 * Open tasks move to Parked, with any "missed" marks and time slots cleared. Nothing is deleted.
 * When habits are picked to keep, the other habits are paused too.
 */
export function planFreshStart(tasks: Task[], now: Date, keep: Id[] = []): { save: Task[]; parked: number } {
  // Habits start fresh every day anyway, so they are not parked with the tasks.
  const once = tasks.filter((t) => !t.repeat);
  const open = once.filter((t) => t.status !== 'done' && !t.parked);
  const save = once.filter((t) => t.status !== 'done' && (!t.parked || t.missed)).map((t) => (t.parked ? { ...t, missed: false } : park(t, now)));
  if (keep.length) {
    for (const t of activeSeries(tasks)) if (!t.parked && !keep.includes(t.seriesId!)) save.push(pauseHabit(t, now));
  }
  return { save, parked: open.length };
}

/**
 * A habit is paused by parking its newest record. A finished record would not pause it, so then a
 * parked one is added for the next day without a record.
 */
function pauseHabit(t: Task, now: Date): Task {
  if (t.status !== 'done') return park(t, now);
  const today = localDay(now);
  const day = t.dueDate === today ? addDays(today, 1) : today;
  return {
    ...park(t, now), id: `${t.seriesId}:${day}`, dueDate: day, status: 'pending', doneMinimum: false,
    workedSec: 0, completedAt: null, createdAt: now.toISOString(),
  };
}
