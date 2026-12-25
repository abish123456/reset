/**
 * The work timer: one task runs at a time, every stretch of work is kept as its own record,
 * and the week is added up by project.
 */
import { addDays, localDay } from './dates';
import { weekStart } from './money';
import type { Id, Project, Task } from './types';

/** The timer going on now. It stores a start time, so it keeps counting while the app is closed. */
export interface WorkRun {
  taskId: Id;
  startedAt: string; // ISO
}

/** One stretch of work, never crossing midnight. */
export interface TimeEntry {
  id: Id;
  taskId: Id;
  /** The task's name and project at the time, for when the task is no longer here. */
  title: string;
  projectId: Id | null;
  startedAt: string; // ISO
  seconds: number;
}

/** Shorter than this is a mistaken tap. */
export const MIN_ENTRY_SEC = 60;
/** Longer than this and the timer was probably forgotten. */
export const FORGOTTEN_SEC = 8 * 3600;
/** When to ask "still working?". */
export const STILL_WORKING_SEC = 4 * 3600;

export const workKey = (day: string, id: Id) => `work:${day}:${id}`;

export const runSeconds = (run: WorkRun | null, now: Date): number =>
  run ? Math.max(0, Math.floor((now.getTime() - Date.parse(run.startedAt)) / 1000)) : 0;

/** The records for one run, split at midnight so each day gets its own share. Empty if it was too short. */
export function entriesFor(run: WorkRun, task: Pick<Task, 'title' | 'projectId'>, now: Date, makeId: () => Id): TimeEntry[] {
  if (runSeconds(run, now) < MIN_ENTRY_SEC) return [];
  const out: TimeEntry[] = [];
  let from = new Date(run.startedAt);
  while (from.getTime() < now.getTime()) {
    const midnight = new Date(`${addDays(localDay(from), 1)}T00:00:00`);
    const to = midnight.getTime() < now.getTime() ? midnight : now;
    const seconds = Math.round((to.getTime() - from.getTime()) / 1000);
    if (seconds > 0) out.push({ id: makeId(), taskId: run.taskId, title: task.title, projectId: task.projectId, startedAt: from.toISOString(), seconds });
    from = to;
  }
  return out;
}

/** Every kept record, oldest first. A removed one is saved empty, so other phones hear of it. */
export function allEntries(settings: Record<string, unknown>): TimeEntry[] {
  const out: TimeEntry[] = [];
  for (const [key, value] of Object.entries(settings)) {
    const v = value as Partial<TimeEntry> | null;
    if (!key.startsWith('work:') || !v?.startedAt || !v.taskId || !(v.seconds! > 0)) continue;
    out.push({ id: key.slice(key.lastIndexOf(':') + 1), taskId: v.taskId, title: v.title ?? '', projectId: v.projectId ?? null, startedAt: v.startedAt, seconds: v.seconds! });
  }
  return out.sort((a, b) => a.startedAt.localeCompare(b.startedAt) || a.id.localeCompare(b.id));
}

export interface WorkShare {
  id: Id | null;
  name: string;
  seconds: number;
}

export interface WorkWeek {
  /** Monday. */
  from: string;
  /** Monday to Sunday. */
  days: Array<{ day: string; seconds: number }>;
  total: number;
  /** Most time first. */
  projects: WorkShare[];
  tasks: WorkShare[];
}

/**
 * The week that holds `day`. A task's present project is used, so filing a task later moves its past time too.
 * The running timer counts as well.
 */
export function workWeek(
  entries: TimeEntry[], tasks: Task[], projects: Project[], day: string, run: WorkRun | null = null, now: Date = new Date(),
): WorkWeek {
  const from = weekStart(day);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const names = new Map(projects.map((p) => [p.id, p.name]));
  const days = Array.from({ length: 7 }, (_, i) => ({ day: addDays(from, i), seconds: 0 }));
  const perProject = new Map<Id | null, number>();
  const perTask = new Map<Id, WorkShare>();
  const running = run && byId.get(run.taskId) ? entriesFor(run, byId.get(run.taskId)!, now, () => 'running') : [];
  for (const e of [...entries, ...running]) {
    const slot = days.find((d) => d.day === localDay(new Date(e.startedAt)));
    if (!slot) continue;
    slot.seconds += e.seconds;
    const task = byId.get(e.taskId);
    const pid = task ? task.projectId : e.projectId;
    const project = pid && names.has(pid) ? pid : null;
    perProject.set(project, (perProject.get(project) ?? 0) + e.seconds);
    const share = perTask.get(e.taskId) ?? { id: e.taskId, name: task?.title ?? e.title, seconds: 0 };
    share.seconds += e.seconds;
    perTask.set(e.taskId, share);
  }
  const bySize = (a: WorkShare, b: WorkShare) => b.seconds - a.seconds || a.name.localeCompare(b.name);
  return {
    from,
    days,
    total: days.reduce((n, d) => n + d.seconds, 0),
    projects: [...perProject].map(([id, seconds]) => ({ id, name: id ? names.get(id)! : 'No project', seconds })).sort(bySize),
    tasks: [...perTask.values()].sort(bySize),
  };
}
