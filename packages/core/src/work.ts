/**
 * The work timer: one task runs at a time, every stretch of work is kept as its own record,
 * and the week is added up by project.
 */
import { addDays, localDay } from './dates';
import { weekStart } from './money';
import { monthDays } from './office';
import { isLapsed } from './repeat';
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
  /** For a task's share: the project it is under now. */
  projectId?: Id | null;
}

export interface WorkReport {
  /** First and last day covered. */
  from: string;
  to: string;
  days: Array<{ day: string; seconds: number }>;
  total: number;
  /** Most time first. */
  projects: WorkShare[];
  tasks: WorkShare[];
}

/** Monday to Sunday. */
export type WorkWeek = WorkReport;

export interface WorkMonth extends WorkReport {
  /** YYYY-MM. */
  month: string;
  /** The month cut into Monday-to-Sunday pieces, so the first and last can be short. */
  weeks: Array<{ from: string; to: string; seconds: number }>;
}

/**
 * Time between two days, both included. A task's present project is used, so filing a task later moves its past time too.
 * The running timer counts as well.
 */
function workBetween(
  entries: TimeEntry[], tasks: Task[], projects: Project[], from: string, to: string, run: WorkRun | null, now: Date,
): WorkReport {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const names = new Map(projects.map((p) => [p.id, p.name]));
  const days: WorkReport['days'] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push({ day: d, seconds: 0 });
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
    const share = perTask.get(e.taskId) ?? { id: e.taskId, name: task?.title ?? e.title, seconds: 0, projectId: project };
    share.seconds += e.seconds;
    perTask.set(e.taskId, share);
  }
  const bySize = (a: WorkShare, b: WorkShare) => b.seconds - a.seconds || a.name.localeCompare(b.name);
  return {
    from,
    to,
    days,
    total: days.reduce((n, d) => n + d.seconds, 0),
    projects: [...perProject].map(([id, seconds]) => ({ id, name: id ? names.get(id)! : 'No project', seconds })).sort(bySize),
    tasks: [...perTask.values()].sort(bySize),
  };
}

/** The week that holds `day`. */
export function workWeek(
  entries: TimeEntry[], tasks: Task[], projects: Project[], day: string, run: WorkRun | null = null, now: Date = new Date(),
): WorkWeek {
  const from = weekStart(day);
  return workBetween(entries, tasks, projects, from, addDays(from, 6), run, now);
}

/** One calendar month, `month` being YYYY-MM. */
export function workMonth(
  entries: TimeEntry[], tasks: Task[], projects: Project[], month: string, run: WorkRun | null = null, now: Date = new Date(),
): WorkMonth {
  const all = monthDays(month);
  const report = workBetween(entries, tasks, projects, all[0]!, all[all.length - 1]!, run, now);
  const weeks: WorkMonth['weeks'] = [];
  for (const d of report.days) {
    const last = weeks[weeks.length - 1];
    if (last && weekStart(d.day) === weekStart(last.from)) { last.to = d.day; last.seconds += d.seconds; }
    else weeks.push({ from: d.day, to: d.day, seconds: d.seconds });
  }
  return { ...report, month, weeks };
}

/** How a task stands in the Work view. Worked out from the timer and the time kept, so it is never out of step. */
export type WorkStatus = 'pending' | 'progress' | 'paused' | 'done';

export const workStatus = (t: Task, run: WorkRun | null): WorkStatus =>
  t.status === 'done' ? 'done' : run?.taskId === t.id ? 'progress' : t.workedSec > 0 ? 'paused' : 'pending';

export type WorkFilter = 'all' | WorkStatus | 'parked';

export interface WorkQuery {
  filter: WorkFilter;
  /** A project's id, null for tasks in none, or 'any'. */
  project: Id | null | 'any';
  search: string;
}

/** A finished copy of a habit nobody timed is not work: it would bury the list and inflate the counts. */
const isWork = (t: Task, today: string) => !isLapsed(t, today) && !(t.seriesId && t.status === 'done' && t.workedSec === 0);

/** A task whose project was removed counts as being in none. */
const projectIn = (t: Task, projects: Project[]): Id | null => (projects.some((p) => p.id === t.projectId) ? t.projectId : null);

/**
 * The tasks for the Work view, with how many there are of each kind. Project and search narrow both.
 * "all" is every task, open ones first with the running one on top, finished ones after them, newest first.
 */
export function workTasks(
  tasks: Task[], projects: Project[], run: WorkRun | null, today: string, q: WorkQuery,
): { list: Task[]; counts: Record<WorkFilter, number>; done: Task[] } {
  const words = q.search.trim().toLowerCase();
  const base = tasks.filter((t) => isWork(t, today)
    && (q.project === 'any' || projectIn(t, projects) === q.project)
    && (!words || t.title.toLowerCase().includes(words)));
  const parked = base.filter((t) => t.parked && t.status !== 'done');
  const live = base.filter((t) => !t.parked || t.status === 'done');
  const counts: Record<WorkFilter, number> = { all: 0, pending: 0, progress: 0, paused: 0, done: 0, parked: parked.length };
  for (const t of live) counts[workStatus(t, run)]++;
  counts.all = live.length;
  const done = live.filter((t) => t.status === 'done').sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  const rank = (t: Task) => ({ progress: 0, paused: 1, pending: 2, done: 3 })[workStatus(t, run)];
  const list = q.filter === 'parked' ? parked
    : q.filter === 'done' ? done
    : live.filter((t) => (q.filter === 'all' ? t.status !== 'done' : workStatus(t, run) === q.filter))
      .sort((a, b) => rank(a) - rank(b) || (a.dueDate ?? '').localeCompare(b.dueDate ?? '') || a.createdAt.localeCompare(b.createdAt))
      .concat(q.filter === 'all' ? done : []);
  return { list, counts, done };
}

export interface ProjectStats {
  done: number;
  open: number;
  /** Finished share of its tasks, 0 to 100. */
  pct: number;
}

/** Parked tasks are set aside, so they count neither way. */
export function projectStats(projectId: Id, tasks: Task[], today: string): ProjectStats {
  const mine = tasks.filter((t) => t.projectId === projectId && isWork(t, today) && (!t.parked || t.status === 'done'));
  const done = mine.filter((t) => t.status === 'done').length;
  return { done, open: mine.length - done, pct: mine.length ? Math.round((done / mine.length) * 100) : 0 };
}

export interface PlanVsTracked {
  /** Tasks with a planned length that were due or worked on in that time. */
  tasks: number;
  plannedMin: number;
  /** Time in it on those same tasks, so the two can be compared. */
  trackedSec: number;
}

export function planVsTracked(period: WorkReport, tasks: Task[]): PlanVsTracked {
  const tracked = new Map(period.tasks.map((s) => [s.id, s.seconds]));
  const mine = tasks.filter((t) => t.estimateMin && !t.parked
    && (tracked.has(t.id) || (t.dueDate !== null && t.dueDate >= period.from && t.dueDate <= period.to && !t.seriesId)));
  return {
    tasks: mine.length,
    plannedMin: mine.reduce((n, t) => n + t.estimateMin!, 0),
    trackedSec: mine.reduce((n, t) => n + (tracked.get(t.id) ?? 0), 0),
  };
}
