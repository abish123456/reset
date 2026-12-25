/** Office In and Out, what kind of day each one was, and the month's count. */
import { addDays, weekdayOf } from './dates';
import type { AttendanceStatus } from './types';

export type DayType = AttendanceStatus | 'holiday' | 'weekoff';

export const DAY_TYPES: Array<{ value: DayType; label: string; short: string }> = [
  { value: 'office', label: 'Office', short: 'O' },
  { value: 'wfh', label: 'Home', short: 'H' },
  { value: 'half-day', label: 'Half day', short: '½' },
  { value: 'leave', label: 'Leave', short: 'L' },
  { value: 'holiday', label: 'Holiday', short: 'Ho' },
  { value: 'weekoff', label: 'Week off', short: 'W' },
];

export interface OfficeDay {
  type: DayType | null;
  in: string | null; // HH:MM
  out: string | null;
  breakMin: number;
  /** The office hours that day, kept so changing them later does not rewrite the past. */
  start: string | null;
  end: string | null;
  note?: string;
}

export const EMPTY_DAY: OfficeDay = { type: null, in: null, out: null, breakMin: 0, start: null, end: null };

export const officeKey = (day: string) => `office:${day}`;

/** The kinds of day on which someone is at work. */
export const isWorking = (type: DayType | null) => type === 'office' || type === 'wfh' || type === 'half-day';

/**
 * What a day was. Leave is shared with the leave days that pause reminders. A day nobody marked is a
 * week off when it is not one of the office days, and otherwise unknown.
 */
export function dayType(day: string, record: OfficeDay | undefined, officeDays: number[], leaveDays: string[]): DayType | null {
  if (leaveDays.includes(day)) return 'leave';
  if (record?.type && record.type !== 'leave') return record.type;
  return officeDays.includes(weekdayOf(day)) ? null : 'weekoff';
}

const minutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** How far `a` is after `b`, taking the shorter way round midnight. */
const after = (a: string, b: string) => ((((minutes(a) - minutes(b) + 720) % 1440) + 1440) % 1440) - 720;

/** Time at work less breaks, or null until both taps are there. */
export function workedMin(r: OfficeDay | undefined): number | null {
  if (!r?.in || !r.out) return null;
  return Math.max(0, ((minutes(r.out) - minutes(r.in) + 1440) % 1440) - r.breakMin);
}

/** Minutes late, counted only past the grace time, and only for a day at the office. */
export function lateMin(type: DayType | null, r: OfficeDay | undefined, graceMin: number): number {
  if (type !== 'office' || !r?.in || !r.start) return 0;
  const by = after(r.in, r.start);
  return by > graceMin ? by : 0;
}

export function earlyMin(type: DayType | null, r: OfficeDay | undefined, graceMin: number): number {
  if (type !== 'office' || !r?.out || !r.end) return 0;
  const by = after(r.end, r.out);
  return by > graceMin ? by : 0;
}

/** Every day of a "YYYY-MM" month. */
export function monthDays(month: string): string[] {
  const out: string[] = [];
  for (let day = `${month}-01`; day.startsWith(month); day = addDays(day, 1)) out.push(day);
  return out;
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

export interface MonthSummary {
  office: number;
  wfh: number;
  halfDay: number;
  leave: number;
  holiday: number;
  weekoff: number;
  /** Office days that have passed with nothing recorded, counted from the first day that has something. */
  unmarked: number;
  /** A half day counts as half. */
  worked: number;
  lateDays: number;
  earlyDays: number;
  workedMin: number;
}

/** The month so far: days up to today only. */
export function monthSummary(month: string, log: Record<string, OfficeDay>, officeDays: number[], leaveDays: string[], today: string, graceMin: number): MonthSummary {
  const out: MonthSummary = { office: 0, wfh: 0, halfDay: 0, leave: 0, holiday: 0, weekoff: 0, unmarked: 0, worked: 0, lateDays: 0, earlyDays: 0, workedMin: 0 };
  const first = Object.keys(log).sort()[0];
  for (const day of monthDays(month)) {
    if (day > today) break;
    const r = log[day];
    const type = dayType(day, r, officeDays, leaveDays);
    if (type === 'office') out.office++;
    else if (type === 'wfh') out.wfh++;
    else if (type === 'half-day') out.halfDay++;
    else if (type === 'leave') out.leave++;
    else if (type === 'holiday') out.holiday++;
    else if (type === 'weekoff') out.weekoff++;
    else if (first && day >= first && day < today) out.unmarked++;
    if (lateMin(type, r, graceMin)) out.lateDays++;
    if (earlyMin(type, r, graceMin)) out.earlyDays++;
    out.workedMin += workedMin(r) ?? 0;
  }
  out.worked = out.office + out.wfh + out.halfDay / 2;
  return out;
}

/** Days off work of any kind, for choosing the days-off wake time. */
export function restDays(log: Record<string, OfficeDay>, leaveDays: string[]): string[] {
  return [...new Set([...leaveDays, ...Object.keys(log).filter((d) => log[d]!.type === 'holiday' || log[d]!.type === 'weekoff')])];
}

/** What the reminder planner needs to ask for In and Out. */
export interface OfficePlan {
  remind: boolean;
  start: string | null;
  end: string | null;
  officeDays: number[];
  log: Record<string, OfficeDay>;
}

export function officeReminders(day: string, o: OfficePlan, leaveDays: string[]): Array<{ key: string; kind: 'office-in' | 'office-out'; time: string; title: string; body: string }> {
  if (!o.remind) return [];
  const r = o.log[day];
  const type = dayType(day, r, o.officeDays, leaveDays);
  // An office day nobody has marked yet is still a working day.
  if (type !== null && !isWorking(type)) return [];
  const out: ReturnType<typeof officeReminders> = [];
  if (o.start && !r?.in) out.push({ key: `office-in:${day}`, kind: 'office-in', time: o.start, title: 'Office time', body: `Starts at ${o.start}. Tap when you are in.` });
  // A half day ends at its own time, so it is not asked for.
  if (o.end && !r?.out && type !== 'half-day') out.push({ key: `office-out:${day}`, kind: 'office-out', time: o.end, title: 'Time to wrap up', body: 'Tap when you leave.' });
  return out;
}
