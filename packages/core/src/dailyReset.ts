import { addDays, localDay } from './dates';
import { moveToTomorrow, park, splitTasks, unpark } from './taskOps';
import type { SkipRecord, Task } from './types';

/** What to do with something still open when the day closes. Nothing is ever hard-deleted. */
export const LEFTOVER_CHOICES = ['tomorrow', 'later', 'park', 'drop'] as const;
export type LeftoverChoice = (typeof LEFTOVER_CHOICES)[number];
export const LATER_DAYS = 3;

export interface Scorecard {
  done: number;
  skipped: number;
  missed: number;
  open: number;
}

/** Still open today: no date, or due today or earlier. */
export const leftovers = (tasks: Task[], today: string): Task[] => splitTasks(tasks, today).today;

/** The Daily Reset scorecard. "Done" includes smallest-version completions. */
export function scorecard(tasks: Task[], skips: SkipRecord[], today: string): Scorecard {
  const left = leftovers(tasks, today);
  return {
    done: splitTasks(tasks, today).done.length,
    skipped: skips.filter((r) => localDay(new Date(r.createdAt)) === today).length,
    missed: left.filter((t) => t.missed).length,
    open: left.length,
  };
}

/** What gets saved when the day is closed. */
export interface DayRecord {
  day: string; // YYYY-MM-DD
  win: string;
  energy: 1 | 2 | 3 | 4 | 5 | null;
  priorities: string[];
  closedAt: string; // ISO
}

const norm = (s: string) => s.trim().toLowerCase();

/**
 * Titles to prefill "tomorrow's Big 3": open tasks that are going to tomorrow (or already there),
 * flagged big first, then essential, then in list order.
 */
export function suggestPriorities(tasks: Task[], choices: Record<string, LeftoverChoice>, today: string): string[] {
  const tmr = addDays(today, 1);
  const pool = tasks.filter((t) => {
    if (t.status === 'done' || t.parked || t.repeat) return false;
    if (t.dueDate === tmr) return true;
    return (t.dueDate === null || t.dueDate <= today) && (choices[t.id] ?? 'tomorrow') === 'tomorrow';
  });
  return pool
    .map((t, i) => ({ t, i }))
    .sort((a, b) => Number(b.t.big) - Number(a.t.big) || Number(b.t.essential) - Number(a.t.essential) || a.i - b.i)
    .slice(0, 3)
    .map((x) => x.t.title);
}

export interface CloseDayInput {
  choices: Record<string, LeftoverChoice>;
  /** The day picked for a task moved later. Without one it moves LATER_DAYS ahead. */
  dates?: Record<string, string>;
  win: string;
  energy: DayRecord['energy'];
  /** Up to three titles. Empty ones are ignored. A title matching an open task reuses that task. */
  priorities: string[];
}

export interface CloseDayPlan {
  /** New and changed tasks to save. */
  save: Task[];
  /** Tasks to soft-delete (kept in storage with deleted_at so sync can tell other devices). */
  drop: string[];
  record: DayRecord;
}

/** Work out every change needed to close the day. Pure: the caller saves the result. */
export function planCloseDay(
  tasks: Task[],
  input: CloseDayInput,
  ctx: { today: string; now: Date; newId: () => string },
): CloseDayPlan {
  const { today, now } = ctx;
  const tmr = addDays(today, 1);
  const stamp = now.toISOString();
  const changed = new Map<string, Task>();
  const drop = new Set<string>();

  // 1. Leftovers go where the user said. Their Big 3 flag is cleared: tomorrow's Big 3 is chosen below.
  for (const t of leftovers(tasks, today)) {
    if (t.repeat) continue; // a habit needs no decision: it comes back next time

    const choice = input.choices[t.id] ?? 'tomorrow';
    if (choice === 'drop') { drop.add(t.id); continue; }
    const cleared = { ...t, big: false };
    if (choice === 'park') changed.set(t.id, park(cleared, now));
    else if (choice === 'later') {
      const picked = input.dates?.[t.id];
      changed.set(t.id, { ...moveToTomorrow(cleared, today, now), dueDate: picked && picked > today ? picked : addDays(today, LATER_DAYS) });
    }
    else changed.set(t.id, moveToTomorrow(cleared, today, now));
  }

  // 2. Tomorrow's Big 3 (up to three, no repeats). Existing open tasks are reused, otherwise a new one is made.
  const seen = new Set<string>();
  const picks: string[] = [];
  for (const raw of input.priorities) {
    const title = raw.trim();
    if (!title || seen.has(norm(title))) continue;
    seen.add(norm(title));
    picks.push(title);
    if (picks.length === 3) break;
  }
  const current = (t: Task) => changed.get(t.id) ?? t;
  const candidates = tasks.filter((t) => t.status !== 'done' && !drop.has(t.id));
  // Tasks already flagged big for tomorrow that were not re-picked lose the flag, so tomorrow shows exactly the chosen set.
  for (const t of candidates) {
    const c = current(t);
    if (c.big && !seen.has(norm(c.title)) && c.dueDate !== null && c.dueDate > today) {
      changed.set(t.id, { ...c, big: false, updatedAt: stamp });
    }
  }
  for (const title of picks) {
    const match = candidates.find((t) => norm(t.title) === norm(title));
    if (match) {
      const c = current(match);
      const base = c.parked ? unpark(c, today, now) : c;
      changed.set(match.id, { ...base, big: true, dueDate: tmr, missed: false, updatedAt: stamp });
    } else {
      const id = ctx.newId();
      changed.set(id, {
        id, title, projectId: null, status: 'pending', big: true, essential: false, estimateMin: null,
        minimumVersion: null, dueDate: tmr, workedSec: 0, missed: false, doneMinimum: false, startTime: null, parked: false,
        createdAt: stamp, completedAt: null, updatedAt: stamp,
      });
    }
  }

  return {
    save: [...changed.values()],
    drop: [...drop],
    record: { day: today, win: input.win.trim(), energy: input.energy, priorities: picks, closedAt: stamp },
  };
}
