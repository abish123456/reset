import { localDay } from './dates';
import type { FocusSession, Id } from './types';

/** Preset lengths on the hub. The point is to start small: 5 minutes, then decide. */
export const FOCUS_PRESETS = [5, 15, 25, 45] as const;
export const DEFAULT_FOCUS_MIN = 5;
/** "Keep going" adds this much once the timer ends. */
export const EXTEND_SEC = 5 * 60;
/** Planned focus per day, used for the Daily Reset meter. */
export const FOCUS_GOAL_MIN = 180;

/**
 * The session in progress. It stores timestamps, not a ticking counter, so it keeps
 * counting if the app is closed or the phone sleeps. Saved as a setting to survive restarts.
 */
export interface FocusRun {
  taskId: Id | null;
  title: string;
  totalSec: number;
  startedAt: string; // ISO
  /** Set while paused. */
  pausedAt: string | null;
  /** Seconds already spent paused, not counting the current pause. */
  pausedSec: number;
  /** How many times it has been paused. */
  pauses?: number;
}

export function startRun(title: string, taskId: Id | null, minutes: number, now: Date): FocusRun {
  return { taskId, title, totalSec: Math.max(60, Math.round(minutes * 60)), startedAt: now.toISOString(), pausedAt: null, pausedSec: 0 };
}

/** Seconds of real focus so far (pauses excluded), never negative. */
export function elapsedSec(run: FocusRun, now: Date): number {
  const end = run.pausedAt ? new Date(run.pausedAt).getTime() : now.getTime();
  const sec = (end - new Date(run.startedAt).getTime()) / 1000 - run.pausedSec;
  return Math.max(0, Math.floor(sec));
}

export function leftSec(run: FocusRun, now: Date): number {
  return Math.max(0, run.totalSec - elapsedSec(run, now));
}

export function isTimeUp(run: FocusRun, now: Date): boolean {
  return elapsedSec(run, now) >= run.totalSec;
}

export function pauseRun(run: FocusRun, now: Date): FocusRun {
  return run.pausedAt ? run : { ...run, pausedAt: now.toISOString(), pauses: (run.pauses ?? 0) + 1 };
}

export function resumeRun(run: FocusRun, now: Date): FocusRun {
  if (!run.pausedAt) return run;
  const gone = Math.max(0, (now.getTime() - new Date(run.pausedAt).getTime()) / 1000);
  return { ...run, pausedAt: null, pausedSec: run.pausedSec + gone };
}

/** "Keep going": more time on the clock, and a paused run picks up again. */
export function extendRun(run: FocusRun, now: Date, extraSec = EXTEND_SEC): FocusRun {
  return resumeRun({ ...run, totalSec: run.totalSec + extraSec }, now);
}

/** Demo helper: pretend `sec` more seconds have gone by. */
export function skipAhead(run: FocusRun, sec: number): FocusRun {
  return { ...run, startedAt: new Date(new Date(run.startedAt).getTime() - sec * 1000).toISOString() };
}

/**
 * Turn a run into a record. Under half a minute of real time is not logged, so
 * an accidental tap does not clutter the history.
 */
export function finishRun(run: FocusRun, now: Date, id: Id): FocusSession | null {
  const sec = elapsedSec(run, now);
  if (sec < 30) return null;
  return {
    id, taskId: run.taskId, title: run.title, minutes: Math.max(1, Math.round(sec / 60)), startedAt: run.startedAt,
    ...(run.pauses ? { interruptions: run.pauses } : {}),
  };
}

export function focusMinutesOn(sessions: FocusSession[], day: string): number {
  return sessions.filter((s) => localDay(new Date(s.startedAt)) === day).reduce((n, s) => n + s.minutes, 0);
}

/** Minutes of focus logged against one task. Feeds the Today timeline's real durations. */
export function focusMinutesForTask(sessions: FocusSession[], taskId: Id): number {
  return sessions.filter((s) => s.taskId === taskId).reduce((n, s) => n + s.minutes, 0);
}

/** Newest first. */
export function recentSessions(sessions: FocusSession[], limit = 8): FocusSession[] {
  return [...sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id)).slice(0, limit);
}

export function mmss(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** "2h 10m" or "3h" style, with "0m" for nothing. */
export function focusLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h > 0) return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}m`;
}

/** "Today, 09:40" / "Yesterday, 21:10" / "20 Dec, 08:00". */
export function whenLabel(startedAt: string, today: string): string {
  const d = new Date(startedAt);
  const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const day = localDay(d);
  if (day === today) return `Today, ${hhmm}`;
  const t = new Date(`${today}T12:00:00`);
  t.setDate(t.getDate() - 1);
  if (day === localDay(t)) return `Yesterday, ${hhmm}`;
  return `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })}, ${hhmm}`;
}
