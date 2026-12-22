import { isLapsed } from './repeat';
import { localDay } from './dates';
import type { Task } from './types';

export interface WhatNowOptions {
  /** Bad Day Mode: essentials only. */
  badDay: boolean;
  today: string; // YYYY-MM-DD
}

const open = (t: Task) => t.status !== 'done' && !t.parked;

const onToday = (t: Task, today: string) => {
  if (t.status === 'done') return t.completedAt !== null && localDay(new Date(t.completedAt)) === today;
  return (t.dueDate === null || t.dueDate <= today) && !isLapsed(t, today);
};

/**
 * Today's Big 3: tasks flagged big, not parked, essentials only on a bad day.
 * Tasks due after today wait for their day, and tasks finished on an earlier day drop off.
 */
export function bigThree(tasks: Task[], opts: WhatNowOptions): Task[] {
  return tasks.filter((t) => t.big && !t.parked && onToday(t, opts.today) && (!opts.badDay || t.essential)).slice(0, 3);
}

/** The Bad Day Mode list: every essential task for today, open ones first. Not capped, because the list is short by design. */
export function essentials(tasks: Task[], today: string): Task[] {
  return tasks
    .filter((t) => t.essential && !t.parked && onToday(t, today))
    .map((t, i) => ({ t, i }))
    .sort((a, b) => Number(a.t.status === 'done') - Number(b.t.status === 'done') || a.i - b.i)
    .map((x) => x.t);
}

/**
 * The single "What now" card. Order: running task, overdue essentials, overdue, due today, then short wins.
 * On a bad day only essential tasks are considered.
 */
export function pickWhatNow(tasks: Task[], opts: WhatNowOptions): Task | null {
  // Tasks planned for a later day wait for it, so "move to tomorrow" really takes them off today's card.
  const pool = tasks.filter((t) => open(t) && !isLapsed(t, opts.today) && (t.dueDate === null || t.dueDate <= opts.today) && (!opts.badDay || t.essential));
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
