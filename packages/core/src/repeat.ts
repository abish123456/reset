import { addDays, localDay, weekdayOf } from './dates';
import type { Id, Repeat, Task } from './types';

/**
 * Repeating tasks. Each day a habit is due gets its own record, so the history of what was done stays.
 * The id of a new day's record is worked out from the series and the date, so two devices creating it
 * end up with one record, not two.
 */
export type RepeatChoice = 'daily' | 'weekdays' | 'weekly';
export const REPEAT_CHOICES: Array<{ key: RepeatChoice; label: string }> = [
  { key: 'daily', label: 'Every day' },
  { key: 'weekdays', label: 'Weekdays' },
  { key: 'weekly', label: 'Weekly' },
];

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "weekly" means the same weekday as `day`. */
export const ruleFor = (choice: RepeatChoice, day: string): Repeat => (choice === 'weekly' ? `weekly:${weekdayOf(day)}` : choice);
export const choiceOf = (rule: Repeat | null | undefined): RepeatChoice | null => (!rule ? null : rule.startsWith('weekly') ? 'weekly' : (rule as RepeatChoice));

export function repeatLabel(rule: Repeat): string {
  if (rule === 'daily') return 'Every day';
  if (rule === 'weekdays') return 'Weekdays';
  return `Every ${DAY_NAMES[Number(rule.split(':')[1])]}`;
}

export function repeatsOn(rule: Repeat, day: string): boolean {
  if (rule === 'daily') return true;
  const w = weekdayOf(day);
  if (rule === 'weekdays') return w >= 1 && w <= 5;
  return w === Number(rule.split(':')[1]);
}

/** A repeat whose day went by unfinished. It stays in storage as history but leaves every list, so habits never pile up. */
export const isLapsed = (t: Task, today: string): boolean =>
  !!t.repeat && t.status !== 'done' && !t.parked && t.dueDate !== null && t.dueDate < today;

/** Start, change or stop repeating. Stopping keeps the series id, which is how every device knows it has stopped. */
export function setRepeat(t: Task, choice: RepeatChoice | null, ctx: { today: string; now: Date; newSeriesId: Id }): Task {
  const updatedAt = ctx.now.toISOString();
  if (!choice) return { ...t, repeat: null, updatedAt };
  const dueDate = t.status !== 'done' && (t.dueDate === null || t.dueDate < ctx.today) ? ctx.today : (t.dueDate ?? ctx.today);
  const seriesId = t.repeat && t.seriesId ? t.seriesId : ctx.newSeriesId;
  return { ...t, repeat: ruleFor(choice, dueDate), seriesId, dueDate, updatedAt };
}

/** The newest record of every series that is still repeating. */
export function activeSeries(tasks: Task[]): Task[] {
  const latest = new Map<Id, Task>();
  const stopped = new Set<Id>();
  for (const t of tasks) {
    if (!t.seriesId) continue;
    if (!t.repeat) { stopped.add(t.seriesId); continue; }
    const cur = latest.get(t.seriesId);
    const a = `${t.dueDate ?? ''}|${t.updatedAt}`;
    if (!cur || a > `${cur.dueDate ?? ''}|${cur.updatedAt}`) latest.set(t.seriesId, t);
  }
  return [...latest].filter(([id]) => !stopped.has(id)).map(([, t]) => t);
}

/**
 * The records that should exist for `day` and do not yet. A parked habit is paused: nothing new
 * until it is brought back.
 */
export function dueOccurrences(tasks: Task[], day: string): Task[] {
  return activeSeries(tasks)
    .filter((t) => t.dueDate !== null && t.dueDate < day && !(t.parked && t.status !== 'done') && repeatsOn(t.repeat!, day))
    .map((t) => {
      // A fixed time, so every device creates exactly the same record.
      const stamp = `${day}T00:00:00.000Z`;
      return {
        ...t, id: `${t.seriesId}:${day}`, dueDate: day, status: 'pending' as const, parked: false, missed: false,
        doneMinimum: false, workedSec: 0, completedAt: null, createdAt: stamp, updatedAt: stamp,
      };
    });
}

export const HABIT_WINDOW = 7;

/**
 * How a habit went over the last week: days done out of days it was due since it began.
 * Today counts only once it is done, and leave days never count against you.
 */
export function habitRecord(tasks: Task[], task: Task, today: string, leaveDays: string[] = []): { done: number; due: number } {
  const members = tasks.filter((t) => t.seriesId && t.seriesId === task.seriesId);
  const start = members.reduce((min, t) => {
    const day = t.dueDate ?? localDay(new Date(t.createdAt));
    return day < min ? day : min;
  }, today);
  let done = 0;
  let due = 0;
  for (let i = 0; i < HABIT_WINDOW; i++) {
    const day = addDays(today, -i);
    if (day < start) break;
    if (members.some((t) => t.status === 'done' && t.dueDate === day)) { done++; due++; }
    else if (i > 0 && task.repeat && repeatsOn(task.repeat, day) && !leaveDays.includes(day)) due++;
  }
  return { done, due };
}

/** All habits together over some days: how often they were done out of how often they were due. */
export function habitsKept(tasks: Task[], from: string, to: string, today: string, leaveDays: string[] = []): { done: number; due: number } {
  const series = new Map<string, Task[]>();
  for (const t of tasks) if (t.seriesId) series.set(t.seriesId, [...(series.get(t.seriesId) ?? []), t]);
  let done = 0;
  let due = 0;
  for (const members of series.values()) {
    const rule = members.reduce((a, b) => ((a.dueDate ?? '') >= (b.dueDate ?? '') ? a : b)).repeat;
    const start = members.reduce((min, t) => {
      const day = t.dueDate ?? localDay(new Date(t.createdAt));
      return day < min ? day : min;
    }, '9999-12-31');
    for (let day = from > start ? from : start; day <= to && day <= today; day = addDays(day, 1)) {
      if (members.some((t) => t.status === 'done' && t.dueDate === day)) { done++; due++; }
      // Today still has time left, and leave days never count against anyone.
      else if (day < today && rule && repeatsOn(rule, day) && !leaveDays.includes(day)) due++;
    }
  }
  return { done, due };
}
