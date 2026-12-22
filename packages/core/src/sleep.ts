/** Sleep from two taps, "Going to bed" and "I'm up". A night belongs to the day you wake on. */
import { weekdayOf } from './dates';
import { DEFAULT_OFFICE_DAYS } from './profile';

/** Time taken off each night for falling asleep. */
export const FALL_ASLEEP_MIN = 15;

export interface SleepSettings {
  goalMin: number;
  /** Wake time on office days, "HH:MM". */
  wakeTime: string;
  /** Wake time on days off and leave days. */
  freeWakeTime: string;
  bedReminder: boolean;
  wakeReminder: boolean;
  windDownMin: number;
}

export const DEFAULT_SLEEP_SETTINGS: SleepSettings = { goalMin: 480, wakeTime: '07:00', freeWakeTime: '08:00', bedReminder: false, wakeReminder: false, windDownMin: 30 };

export const mergeSleepSettings = (saved: Partial<SleepSettings> | null | undefined): SleepSettings => ({ ...DEFAULT_SLEEP_SETTINGS, ...(saved ?? {}) });

export interface SleepNight {
  bedAt: string; // ISO
  wakeAt: string; // ISO
  /** How it felt, 1 to 5. */
  rating?: number | null;
}

export const sleepKey = (wakeDay: string) => `sleep:${wakeDay}`;

export const sleptMin = (n: SleepNight) => Math.max(0, Math.round((Date.parse(n.wakeAt) - Date.parse(n.bedAt)) / 60_000) - FALL_ASLEEP_MIN);

/** Between half an hour and 18 hours in bed. Anything else is a forgotten tap. */
export function isNight(bedAt: Date, wakeAt: Date): boolean {
  const min = (wakeAt.getTime() - bedAt.getTime()) / 60_000;
  return min >= 30 && min <= 18 * 60;
}

/** A night typed in afterwards. A bedtime later in the day than the wake time was the evening before. */
export function nightFromTimes(wakeDay: string, bed: string, wake: string): { bedAt: Date; wakeAt: Date } {
  const wakeAt = new Date(`${wakeDay}T${wake}:00`);
  const bedAt = new Date(`${wakeDay}T${bed}:00`);
  if (bedAt.getTime() >= wakeAt.getTime()) bedAt.setDate(bedAt.getDate() - 1);
  return { bedAt, wakeAt };
}

export const isFreeDay = (day: string, leaveDays: string[], officeDays: number[] = DEFAULT_OFFICE_DAYS) => !officeDays.includes(weekdayOf(day)) || leaveDays.includes(day);

export const wakeTimeOn = (day: string, s: SleepSettings, leaveDays: string[], officeDays?: number[]) => (isFreeDay(day, leaveDays, officeDays) ? s.freeWakeTime : s.wakeTime);

/** When to be in bed to sleep the goal before waking on `wakeDay`. */
export function bedtimeBefore(wakeDay: string, s: SleepSettings, leaveDays: string[], officeDays?: number[]): Date {
  const wake = new Date(`${wakeDay}T${wakeTimeOn(wakeDay, s, leaveDays, officeDays)}:00`);
  return new Date(wake.getTime() - (s.goalMin + FALL_ASLEEP_MIN) * 60_000);
}

export type Consistency = 'steady' | 'uneven' | 'irregular';

export interface SleepStats {
  nights: number;
  avgMin: number;
  /** Minutes short of the goal, added over the recorded nights. */
  debtMin: number;
  goalNights: number;
  /** Needs at least three nights. */
  consistency: Consistency | null;
}

/** Minutes after noon, so bedtimes either side of midnight sit next to each other. */
const afterNoon = (iso: string) => {
  const d = new Date(iso);
  return (d.getHours() * 60 + d.getMinutes() + 720) % 1440;
};

export function sleepStats(nights: SleepNight[], goalMin: number): SleepStats {
  if (nights.length === 0) return { nights: 0, avgMin: 0, debtMin: 0, goalNights: 0, consistency: null };
  const slept = nights.map(sleptMin);
  const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
  // The wider of how far bedtime moved and how far wake time moved.
  const moved = Math.max(spread(nights.map((n) => afterNoon(n.bedAt))), spread(nights.map((n) => afterNoon(n.wakeAt))));
  return {
    nights: nights.length,
    avgMin: Math.round(slept.reduce((a, b) => a + b, 0) / slept.length),
    debtMin: slept.reduce((a, m) => a + Math.max(0, goalMin - m), 0),
    goalNights: slept.filter((m) => m >= goalMin).length,
    consistency: nights.length < 3 ? null : moved <= 30 ? 'steady' : moved > 60 ? 'irregular' : 'uneven',
  };
}

/** "7 h 30 min". */
export function durationLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
