/** Alarms the person sets themselves. Everything else that rings is worked out from their data. */
import { addDays, localDay, weekdayOf } from './dates';
import type { Id } from './types';

export const SNOOZE_CHOICES = [5, 10, 15, 30] as const;
export type SnoozeMin = (typeof SNOOZE_CHOICES)[number];

export interface Alarm {
  id: Id;
  label: string;
  time: string; // HH:MM
  /** Weekdays it repeats on, 0 is Sunday. Empty means once. */
  days: number[];
  /** The day of a one-time alarm. */
  date: string | null;
  on: boolean;
  snoozeMin: SnoozeMin;
}

const at = (day: string, time: string) => new Date(`${day}T${time}:00`);

/** Fill in the day of a one-time alarm: today if that time is still to come, otherwise tomorrow. */
export function scheduleAlarm(a: Omit<Alarm, 'date'>, now: Date): Alarm {
  const days = [...new Set(a.days)].sort();
  if (days.length) return { ...a, days, date: null };
  const today = localDay(now);
  return { ...a, days, date: at(today, a.time).getTime() > now.getTime() ? today : addDays(today, 1) };
}

export const ringsOn = (a: Alarm, day: string) => a.on && (a.days.length ? a.days.includes(weekdayOf(day)) : a.date === day);

/** A one-time alarm whose moment has passed. */
export const isOver = (a: Alarm, now: Date) => a.days.length === 0 && !!a.date && at(a.date, a.time).getTime() <= now.getTime();

const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Weekdays", "Mon, Wed" and so on. */
export function daysLabel(days: number[]): string {
  if (days.length === 0) return 'None';
  if (days.length === 7) return 'Every day';
  const key = [...days].sort().join('');
  if (key === '12345') return 'Weekdays';
  if (key === '06') return 'Weekends';
  return [...days].sort().map((d) => SHORT[d]).join(', ');
}

export function alarmDaysLabel(a: Alarm, now: Date): string {
  if (a.days.length) return daysLabel(a.days);
  if (isOver(a, now)) return 'Once, done';
  return a.date === localDay(now) ? 'Once, today' : 'Once, tomorrow';
}
