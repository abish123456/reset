import { addDays, daysBetween } from './dates';
import { monthDays, shiftMonth } from './office';
import type { Id } from './types';

/** Bills and renewals: things with a date that come round again. */
export type DueEvery = 'once' | 'month' | 'quarter' | 'halfyear' | 'year' | 'days';

export const DUE_EVERY: Array<{ value: DueEvery; label: string }> = [
  { value: 'once', label: 'Once' },
  { value: 'month', label: 'Monthly' },
  { value: 'quarter', label: 'Every 3 months' },
  { value: 'halfyear', label: 'Every 6 months' },
  { value: 'year', label: 'Yearly' },
  { value: 'days', label: 'Every few days' },
];

const MONTH_STEP = { month: 1, quarter: 3, halfyear: 6, year: 12 } as const;

/** What the person types. */
export interface DueDraft {
  title: string;
  /** Rupees, if it is worth noting. */
  amount: number | null;
  /** When it is next due, YYYY-MM-DD. */
  date: string;
  every: DueEvery;
  /** Only for "every few days", like a 28-day phone recharge. */
  everyDays: number;
  /** How many days ahead the first reminder comes. */
  remindDays: number;
}

export interface Due extends DueDraft {
  id: Id;
  /** The day of the month that was chosen, so the 31st comes back after a short month. */
  anchor: number;
  lastDone: string | null;
  /** A one-off that has been dealt with. */
  finished: boolean;
  /** What "Undo" goes back to. */
  undo: { date: string; lastDone: string | null } | null;
}

export const DUE_TIME = '09:00';

export function newDue(id: Id, draft: DueDraft, old?: Due): Due {
  const same = old && old.date === draft.date;
  return {
    ...draft, id, title: draft.title.trim(),
    anchor: same ? old.anchor : Number(draft.date.slice(8)),
    lastDone: old?.lastDone ?? null, finished: false, undo: same ? old.undo : null,
  };
}

function monthsLater(date: string, months: number, anchor: number): string {
  const month = shiftMonth(date.slice(0, 7), months);
  const days = monthDays(month);
  return days[Math.min(anchor, days.length) - 1]!;
}

/** Marked done on `day`: move on to the next time it is due. */
export function finishDue(d: Due, day: string): Due {
  const undo = { date: d.date, lastDone: d.lastDone };
  if (d.every === 'once') return { ...d, finished: true, lastDone: day, undo };
  // A recharge done late starts counting from the day it was done. Monthly bills keep their date.
  const date = d.every === 'days' ? addDays(d.date > day ? d.date : day, Math.max(1, d.everyDays)) : monthsLater(d.date, MONTH_STEP[d.every], d.anchor);
  return { ...d, date, lastDone: day, undo };
}

export const undoDue = (d: Due): Due => (d.undo ? { ...d, date: d.undo.date, lastDone: d.undo.lastDone, finished: false, undo: null } : d);

/** Records as saved in settings, soonest first. An empty one has been removed. */
export function allDues(settings: Record<string, unknown>): Due[] {
  const out: Due[] = [];
  for (const [key, value] of Object.entries(settings)) {
    if (key.startsWith('due:') && value) out.push({ ...(value as Omit<Due, 'id'>), id: key.slice(4) });
  }
  return sortDues(out);
}

export const dueKey = (id: Id) => `due:${id}`;

export const sortDues = (dues: Due[]): Due[] => [...dues].sort((a, b) => Number(a.finished) - Number(b.finished) || a.date.localeCompare(b.date) || a.title.localeCompare(b.title));

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "25 Jan", with the year only when it is not this one. */
export function shortDate(day: string, today: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return `${d} ${SHORT_MONTHS[m - 1]}${day.slice(0, 4) === today.slice(0, 4) ? '' : ` ${y}`}`;
}

export function dueWhen(date: string, today: string): string {
  const n = daysBetween(today, date);
  if (n < 0) return n === -1 ? '1 day overdue' : `${-n} days overdue`;
  if (n === 0) return 'Due today';
  if (n === 1) return 'Due tomorrow';
  return n <= 14 ? `Due in ${n} days` : `Due ${shortDate(date, today)}`;
}

/** Overdue, or close enough that the first reminder has gone out. */
export const needsAttention = (d: Due, today: string): boolean => !d.finished && daysBetween(today, d.date) <= d.remindDays;

/** One line for Home. */
export function dueLine(dues: Due[], today: string): string {
  const open = sortDues(dues).filter((d) => !d.finished);
  const first = open[0];
  if (!first) return dues.length ? 'All done' : 'Nothing added yet';
  const more = open.filter((d) => needsAttention(d, today)).length - 1;
  return `${first.title} · ${dueWhen(first.date, today).replace(/^Due/, 'due')}${more > 0 ? `, and ${more} more` : ''}`;
}

/** How many days it keeps asking when it is overdue and the app is not opened. */
const CHASE_DAYS = 7;

export interface DueReminder {
  key: string;
  day: string;
  title: string;
  body: string;
}

/**
 * When to speak up: the chosen number of days before, the day before, the day itself,
 * then every day until it is marked done.
 */
export function dueReminders(d: Due, today: string): DueReminder[] {
  if (d.finished) return [];
  const days = new Set([addDays(d.date, -d.remindDays), d.date]);
  if (d.remindDays > 1) days.add(addDays(d.date, -1));
  const overdue = d.date < today;
  for (let i = 0; i < CHASE_DAYS; i++) {
    // Already late: from today. Not yet: the days that would follow.
    days.add(overdue ? addDays(today, i) : addDays(d.date, i + 1));
  }
  const money = d.amount ? `₹${d.amount.toLocaleString('en-IN')} · ` : '';
  return [...days].filter((day) => day >= today).sort().map((day) => {
    const n = daysBetween(day, d.date);
    const when = n < 0 ? 'is overdue' : n === 0 ? 'is due today' : n === 1 ? 'is due tomorrow' : `is due in ${n} days`;
    return { key: `due:${d.id}:${d.date}:${day}`, day, title: `${d.title} ${when}`, body: `${money}Due ${shortDate(d.date, day)}. Press Done once it is sorted.` };
  });
}

/** Which bill, and which time it was due, a reminder was about (snoozed ones included). */
export function dueOfKey(key: string): { id: Id; date: string } | null {
  const m = /(?:^|:)due:([\w-]+):(\d{4}-\d{2}-\d{2}):/.exec(key);
  return m ? { id: m[1]!, date: m[2]! } : null;
}

/** False once that bill has moved on, so an old reminder or snooze is dropped. */
export function stillOwed(key: string, dues: Due[]): boolean {
  const about = dueOfKey(key);
  return !!about && dues.some((d) => d.id === about.id && !d.finished && d.date === about.date);
}
