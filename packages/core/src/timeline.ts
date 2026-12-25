import { addDays, localDay } from './dates';
import { isLapsed } from './repeat';
import type { FocusSession, SkipRecord, Task } from './types';
import type { TimeEntry } from './work';

/** Minutes since midnight. */
export const DAY_START_MIN = 8 * 60;
export const DAY_END_MIN = 21 * 60;
export const STEP_MIN = 15;
/** How much planned work one day can reasonably hold. A setting later; a sensible default for now. */
export const DAY_CAPACITY_MIN = 8 * 60;
/** Length drawn for a finished task when no tracked time exists yet. Only the end time is real. */
const DONE_MARKER_MIN = 15;
/** Used when a task has a start time but no estimate. */
export const DEFAULT_BLOCK_MIN = 30;

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  return h * 60 + m;
}

/** 0..1439 -> "HH:MM". */
export function formatTime(min: number): string {
  const c = Math.max(0, Math.min(24 * 60 - 1, Math.round(min)));
  return `${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`;
}

/** "1h 30m", "45m", "2h". */
export function formatDuration(min: number): string {
  const m = Math.round(min);
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h && r ? `${h}h ${r}m` : h ? `${h}h` : `${r}m`;
}

export type BlockTone = 'plan' | 'ok' | 'warn' | 'bad';

export interface Block {
  id: string;
  taskId: string;
  title: string;
  startMin: number;
  endMin: number;
  tone: BlockTone;
  /** Small second line: "30 min", "Done 10:42", "Smallest version · Tired". */
  sub: string | null;
}

export interface TodayView {
  planned: Block[];
  recorded: Block[];
  /** Open tasks for today that have no time yet. */
  unscheduled: Task[];
  windowStart: number;
  windowEnd: number;
  plannedMin: number;
  plannedCount: number;
  /** Planned tasks that are done. */
  plannedDone: number;
  /** Everything that belongs to today, with or without a time: finished today, planned, or still waiting for a time. */
  dayTotal: number;
  /** Of those, the ones finished today. */
  dayDone: number;
}

const minutesOf = (iso: string) => {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
};

/** Time that was really tracked: focus sessions and the work timer. */
export interface TimedWork {
  focus?: FocusSession[];
  work?: Array<Pick<TimeEntry, 'id' | 'taskId' | 'title' | 'startedAt' | 'seconds'>>;
}

/** Shorter blocks than this could not be read, or told apart from their neighbours. */
const MIN_BLOCK_MIN = 10;

function timedBlocks(timed: TimedWork, today: string): Block[] {
  const onDay = (iso: string) => localDay(new Date(iso)) === today;
  const block = (id: string, taskId: string, title: string, startedAt: string, min: number, sub: string): Block => {
    const startMin = minutesOf(startedAt);
    return { id, taskId, title, startMin, endMin: Math.min(24 * 60, startMin + Math.max(MIN_BLOCK_MIN, min)), tone: 'ok', sub };
  };
  return [
    ...(timed.focus ?? []).filter((f) => onDay(f.startedAt)).map((f) => block(`f-${f.id}`, f.taskId ?? '', f.title, f.startedAt, f.minutes,
      `Focus ${formatDuration(f.minutes)}${f.interruptions ? ` · ${f.interruptions} ${f.interruptions === 1 ? 'interruption' : 'interruptions'}` : ''}`)),
    ...(timed.work ?? []).filter((e) => onDay(e.startedAt)).map((e) => {
      const min = Math.max(1, Math.round(e.seconds / 60));
      return block(`w-${e.id}`, e.taskId, e.title, e.startedAt, min, `Work ${formatDuration(min)}`);
    }),
  ];
}
const doneToday = (t: Task, today: string) => t.status === 'done' && t.completedAt !== null && localDay(new Date(t.completedAt)) === today;

/**
 * Plan vs reality for one day.
 * Planned: tasks with a time that are due today, finished today, or were skipped today.
 * Recorded: what happened. A finished task ends at the time it was ticked off (its length is only real once
 * time tracking exists, so it is drawn as a short marker). A missed or skipped task shows in its planned slot.
 */
export function buildToday(tasks: Task[], skips: SkipRecord[], today: string, timed: TimedWork = {}): TodayView {
  const skipToday = new Map<string, SkipRecord>();
  for (const r of skips) if (r.taskId && localDay(new Date(r.createdAt)) === today) skipToday.set(r.taskId, r);

  const planned: Block[] = [];
  const recorded: Block[] = timedBlocks(timed, today);
  // The last stretch of time on each task, to mark it done there instead of drawing it twice.
  const lastTimed = new Map<string, Block>();
  for (const b of recorded) if (b.taskId && b.startMin >= (lastTimed.get(b.taskId)?.startMin ?? 0)) lastTimed.set(b.taskId, b);
  for (const t of tasks) {
    if (t.parked && t.status !== 'done') continue;
    const skip = skipToday.get(t.id);
    const finished = doneToday(t, today);

    if (t.startTime && (t.dueDate === today || finished || skip)) {
      const startMin = toMinutes(t.startTime);
      const len = t.estimateMin ?? DEFAULT_BLOCK_MIN;
      planned.push({ id: `p-${t.id}`, taskId: t.id, title: t.title, startMin, endMin: startMin + len, tone: 'plan', sub: formatDuration(len) });
      if (!finished && (t.missed && t.dueDate !== null && t.dueDate <= today)) {
        recorded.push({ id: `r-${t.id}`, taskId: t.id, title: t.title, startMin, endMin: startMin + len, tone: 'bad', sub: 'Missed' });
      } else if (!finished && skip) {
        recorded.push({ id: `r-${t.id}`, taskId: t.id, title: t.title, startMin, endMin: startMin + len, tone: 'bad', sub: `Skipped · ${skip.reason}` });
      }
    }
    const timedBlock = lastTimed.get(t.id);
    if (finished && timedBlock) {
      timedBlock.tone = t.doneMinimum ? 'warn' : 'ok';
      timedBlock.sub = `${t.doneMinimum ? 'Smallest version' : 'Done'}${skip ? ` · ${skip.reason}` : ''} · ${timedBlock.sub}`;
    } else if (finished) {
      const end = minutesOf(t.completedAt!);
      const len = t.workedSec > 0 ? Math.max(1, Math.ceil(t.workedSec / 60)) : DONE_MARKER_MIN;
      const start = Math.max(0, end - len);
      const reason = skip ? ` · ${skip.reason}` : '';
      recorded.push({
        id: `r-${t.id}`, taskId: t.id, title: t.title, startMin: start, endMin: Math.max(end, start + 1),
        tone: t.doneMinimum ? 'warn' : 'ok', sub: t.doneMinimum ? `Smallest version${reason}` : `Done ${formatTime(end)}`,
      });
    }
  }
  const byStart = (a: Block, b: Block) => a.startMin - b.startMin || a.endMin - b.endMin;
  planned.sort(byStart);
  recorded.sort(byStart);

  const all = [...planned, ...recorded];
  const windowStart = Math.min(DAY_START_MIN, ...all.map((b) => Math.floor(b.startMin / 60) * 60));
  const windowEnd = Math.min(24 * 60, Math.max(18 * 60, ...all.map((b) => Math.ceil(b.endMin / 60) * 60)));

  const plannedTaskIds = new Set(planned.map((b) => b.taskId));
  const unscheduled = tasks.filter((t) => t.status !== 'done' && !t.parked && !t.startTime && !isLapsed(t, today) && (t.dueDate === null || t.dueDate <= today));
  const dayIds = new Set<string>([...plannedTaskIds, ...unscheduled.map((t) => t.id), ...tasks.filter((t) => doneToday(t, today)).map((t) => t.id)]);
  return {
    planned, recorded, windowStart, windowEnd,
    unscheduled,
    plannedMin: planned.reduce((n, b) => n + (b.endMin - b.startMin), 0),
    plannedCount: planned.length,
    plannedDone: tasks.filter((t) => plannedTaskIds.has(t.id) && doneToday(t, today)).length,
    dayTotal: dayIds.size,
    dayDone: tasks.filter((t) => doneToday(t, today)).length,
  };
}

export interface LaidOutBlock extends Block {
  /** Column inside its overlap group, and how many columns the group needs. Blocks that do not overlap get 0 of 1. */
  col: number;
  cols: number;
}

/** Side-by-side columns for overlapping blocks, so nothing is drawn on top of anything else. */
export function layoutBlocks(blocks: Block[]): LaidOutBlock[] {
  const sorted = [...blocks].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  const out: LaidOutBlock[] = [];
  let group: LaidOutBlock[] = [];
  let groupEnd = -1;
  let colEnds: number[] = [];
  const flush = () => {
    for (const b of group) b.cols = colEnds.length;
    out.push(...group);
    group = [];
    colEnds = [];
  };
  for (const b of sorted) {
    if (group.length && b.startMin >= groupEnd) flush();
    let col = colEnds.findIndex((e) => e <= b.startMin);
    if (col === -1) { col = colEnds.length; colEnds.push(b.endMin); } else colEnds[col] = b.endMin;
    group.push({ ...b, col, cols: 1 });
    groupEnd = Math.max(groupEnd, b.endMin);
  }
  flush();
  return out;
}

/**
 * The first free start (on the 15-minute grid) for `durationMin`, at or after `afterMin`,
 * that does not overlap anything planned and ends by the end of the day window. Null when nothing fits.
 */
export function suggestSlot(
  planned: Array<Pick<Block, 'startMin' | 'endMin'>>,
  durationMin: number,
  afterMin: number,
  opts: { dayStart?: number; dayEnd?: number } = {},
): number | null {
  const dayStart = opts.dayStart ?? DAY_START_MIN;
  const dayEnd = opts.dayEnd ?? DAY_END_MIN;
  let start = Math.max(afterMin, dayStart);
  start = Math.ceil(start / STEP_MIN) * STEP_MIN;
  for (; start + durationMin <= dayEnd; start += STEP_MIN) {
    if (!planned.some((b) => start < b.endMin && b.startMin < start + durationMin)) return start;
  }
  return null;
}

/** Tomorrow's planned load against what a day can hold. Used for the "Tomorrow is full" nudge. */
export function tomorrowLoad(tasks: Task[], today: string): { plannedMin: number; capacityMin: number; over: boolean } {
  const tmr = addDays(today, 1);
  const plannedMin = tasks
    .filter((t) => t.status !== 'done' && !t.parked && t.dueDate === tmr && t.estimateMin)
    .reduce((n, t) => n + (t.estimateMin ?? 0), 0);
  return { plannedMin, capacityMin: DAY_CAPACITY_MIN, over: plannedMin > DAY_CAPACITY_MIN };
}
