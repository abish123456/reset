/** Streaks, and the gentle build-up after a Fresh Start. */
import { streak } from './attendance';
import { daysBetween, localDay } from './dates';
import type { Id, Task } from './types';
import type { WaterTarget } from './water';

/** What is kept after a Fresh Start: the day it began and the habits picked to carry on. */
export interface FreshPlan {
  day: string;
  habits: Id[];
}

export const MAX_FRESH_HABITS = 3;

/** Days on which at least one task or habit was finished. The smallest version counts. */
export function doneDays(tasks: Task[], since: string | null = null): Set<string> {
  const out = new Set<string>();
  for (const t of tasks) {
    if (t.status !== 'done' || !t.completedAt) continue;
    const day = localDay(new Date(t.completedAt));
    if (!since || day >= since) out.add(day);
  }
  return out;
}

/**
 * Days in a row with something finished. Leave days and Bad Day Mode days neither add to it nor break it,
 * today does not break it while it is still going, and a Fresh Start begins a new one.
 */
export function currentStreak(
  tasks: Task[], rest: { leaveDays: string[]; badDays: string[] }, today: string, since: string | null = null,
): number {
  const protectedDays = Object.fromEntries([...rest.leaveDays, ...rest.badDays].map((d) => [d, 'leave' as const]));
  return streak(doneDays(tasks, since), protectedDays, today);
}

/** After a Fresh Start the daily targets begin at half, are at three quarters the week after, then full. */
export function easePct(plan: FreshPlan | null, today: string): 50 | 75 | 100 {
  if (!plan) return 100;
  const n = daysBetween(plan.day, today);
  if (n < 0 || n >= 14) return 100;
  return n < 7 ? 50 : 75;
}

/** A target at that share, rounded to a friendly step. */
export const eased = (value: number, pct: number, step: number): number =>
  pct >= 100 ? value : Math.max(step, Math.round((value * pct) / 100 / step) * step);

/** The water target while building up, with a line saying why it is lower. */
export function easeWater(target: WaterTarget, pct: number): WaterTarget {
  if (pct >= 100) return target;
  const ml = eased(target.ml, pct, 50);
  return { ...target, ml, lines: [...target.lines, { label: `Fresh Start, ${pct}% for now`, ml: ml - target.ml }] };
}
