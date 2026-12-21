import type { Task } from './types';

/** Format tracked seconds like "1h 10m" or "4m 05s". */
export function formatTracked(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (s === 0) return '0m';
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}m ${String(s % 60).padStart(2, '0')}s`;
}

export interface ClockState {
  /** At most one task runs at a time. */
  activeTaskId: string | null;
  /** When the active task started, ISO. */
  startedAt: string | null;
}

export const IDLE_CLOCK: ClockState = { activeTaskId: null, startedAt: null };

/** Start (or resume) a task. Any task already running is paused and its time saved. */
export function startTask(
  tasks: Task[],
  clock: ClockState,
  taskId: string,
  now: Date,
): { tasks: Task[]; clock: ClockState } {
  const flushed = clock.activeTaskId ? pauseTask(tasks, clock, now).tasks : tasks;
  return {
    tasks: flushed.map((t) => (t.id === taskId ? { ...t, status: 'progress', updatedAt: now.toISOString() } : t)),
    clock: { activeTaskId: taskId, startedAt: now.toISOString() },
  };
}

/** Pause the running task and add the elapsed seconds to it. Pausing is not failure. */
export function pauseTask(
  tasks: Task[],
  clock: ClockState,
  now: Date,
): { tasks: Task[]; clock: ClockState } {
  if (!clock.activeTaskId || !clock.startedAt) return { tasks, clock: IDLE_CLOCK };
  const elapsed = Math.max(0, Math.round((now.getTime() - new Date(clock.startedAt).getTime()) / 1000));
  return {
    tasks: tasks.map((t) =>
      t.id === clock.activeTaskId
        ? { ...t, status: 'paused', workedSec: t.workedSec + elapsed, updatedAt: now.toISOString() }
        : t,
    ),
    clock: IDLE_CLOCK,
  };
}

/** Complete a task. If it was running, its time is saved first. */
export function completeTask(
  tasks: Task[],
  clock: ClockState,
  taskId: string,
  now: Date,
): { tasks: Task[]; clock: ClockState } {
  const base = clock.activeTaskId === taskId ? pauseTask(tasks, clock, now) : { tasks, clock };
  return {
    tasks: base.tasks.map((t) =>
      t.id === taskId
        ? { ...t, status: 'done', missed: false, completedAt: now.toISOString(), updatedAt: now.toISOString() }
        : t,
    ),
    clock: base.clock,
  };
}
