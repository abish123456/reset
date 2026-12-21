import type { Task } from './types';

export interface WhatNowOptions {
  /** Bad Day Mode: essentials only. */
  badDay: boolean;
  today: string; // YYYY-MM-DD
}

const open = (t: Task) => t.status !== 'done' && !t.parked;

/** Today's Big 3: tasks flagged big, not parked, essentials only on a bad day. */
export function bigThree(tasks: Task[], opts: Pick<WhatNowOptions, 'badDay'>): Task[] {
  return tasks.filter((t) => t.big && !t.parked && (!opts.badDay || t.essential)).slice(0, 3);
}

/**
 * The single "What now" card. Order: running task, overdue essentials, overdue, due today, then short wins.
 * On a bad day only essential tasks are considered.
 */
export function pickWhatNow(tasks: Task[], opts: WhatNowOptions): Task | null {
  const pool = tasks.filter((t) => open(t) && (!opts.badDay || t.essential));
  if (pool.length === 0) return null;
  const score = (t: Task): number => {
    let s = 0;
    if (t.status === 'progress') s += 100;
    if (t.status === 'paused') s += 20; // resume before starting something new
    if (t.dueDate && t.dueDate < opts.today) s += 40;
    else if (t.dueDate === opts.today) s += 25;
    if (t.essential) s += 30;
    if (t.big) s += 10;
    if (t.estimateMin !== null && t.estimateMin <= 10) s += 5; // an easy win breaks inertia
    return s;
  };
  // Stable: ties keep the original order, so the card does not flicker.
  return pool
    .map((t, i) => ({ t, i, s: score(t) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)[0]!.t;
}

/** Items that were planned today but not done. These go to the Daily Reset. */
export function missedToday(tasks: Task[]): Task[] {
  return tasks.filter((t) => t.missed && open(t));
}
