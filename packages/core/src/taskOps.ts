import { addDays, localDay } from './dates';
import { isLapsed } from './repeat';
import type { SkipRecord, SkipReason, Task } from './types';

export type TaskView = 'today' | 'tomorrow' | 'parked' | 'done';

export interface TaskLists {
  today: Task[];
  tomorrow: Task[];
  parked: Task[];
  /** Completed today. Older completions stay in storage but leave this list. */
  done: Task[];
}

/** Sort the Tasks screen into its four lists. Nothing is ever dropped, only moved. */
export function splitTasks(tasks: Task[], today: string): TaskLists {
  const open = (t: Task) => t.status !== 'done' && !t.parked && !isLapsed(t, today);
  return {
    today: tasks.filter((t) => open(t) && (t.dueDate === null || t.dueDate <= today)),
    tomorrow: tasks.filter((t) => open(t) && t.dueDate !== null && t.dueDate > today),
    parked: tasks.filter((t) => t.parked && t.status !== 'done'),
    done: tasks
      .filter((t) => t.status === 'done' && t.completedAt !== null && localDay(new Date(t.completedAt)) === today)
      .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '')),
  };
}

const stamp = (t: Task, now: Date, patch: Partial<Task>): Task => ({ ...t, ...patch, updatedAt: now.toISOString() });

export const moveToTomorrow = (t: Task, today: string, now: Date): Task =>
  stamp(t, now, { dueDate: addDays(today, 1), missed: false, status: t.status === 'progress' ? 'paused' : t.status });

/** Essential tasks stay on screen in Bad Day Mode. */
export const setEssential = (t: Task, on: boolean, now: Date): Task => stamp(t, now, { essential: on });

// Parking takes a task off the timeline too: a parked task has no time slot.
export const park = (t: Task, now: Date): Task => stamp(t, now, { parked: true, missed: false, startTime: null });

/** Give a task a time today. An overdue or undated task becomes due today, because planning it means doing it today. */
export const schedule = (t: Task, startTime: string, durationMin: number, today: string, now: Date): Task =>
  stamp(t, now, { startTime, estimateMin: durationMin, dueDate: today });

export const unschedule = (t: Task, now: Date): Task => stamp(t, now, { startTime: null });

export const unpark = (t: Task, today: string, now: Date): Task => stamp(t, now, { parked: false, dueDate: today });

export const complete = (t: Task, now: Date, minimum = false): Task =>
  stamp(t, now, { status: 'done', missed: false, doneMinimum: minimum, completedAt: now.toISOString() });

export const reopen = (t: Task, now: Date): Task =>
  stamp(t, now, { status: 'pending', doneMinimum: false, completedAt: null });

export type SkipChoice = 'minimum' | 'tomorrow';

/**
 * What happens when someone says why they could not do a task.
 * "minimum": the smallest version counts as done and keeps streaks alive.
 * "tomorrow": the task moves to tomorrow, no guilt, nothing is lost.
 * Either way the reason is recorded.
 */
export function applySkip(
  task: Task,
  reason: SkipReason,
  choice: SkipChoice,
  ctx: { today: string; now: Date; recordId: string },
): { task: Task; record: SkipRecord } {
  const next = choice === 'minimum' ? complete(task, ctx.now, true) : moveToTomorrow(task, ctx.today, ctx.now);
  return { task: next, record: { id: ctx.recordId, taskId: task.id, reason, createdAt: ctx.now.toISOString() } };
}

/** The reason chosen most often, with how many times and the sample size. Never claims a cause. */
export function topReason(records: SkipRecord[]): { reason: SkipReason; count: number; total: number } | null {
  if (records.length === 0) return null;
  const counts = new Map<SkipReason, number>();
  for (const r of records) counts.set(r.reason, (counts.get(r.reason) ?? 0) + 1);
  const [reason, count] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]!;
  return { reason, count, total: records.length };
}
