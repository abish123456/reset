import type { DayRecord } from './dailyReset';
import { addDays, localDay } from './dates';
import { inr } from './money';
import { durationLabel } from './sleep';
import { hasEntry, type ModuleDay } from './summaries';
import type { Expense, FocusSession, SkipReason, SkipRecord, Task } from './types';

/** Patterns look this far back, whatever period the metrics show. */
export const PATTERN_DAYS = 60;
export type InsightPeriod = 7 | 30;

export interface Metric {
  total: number;
  /** One value per day, oldest first. */
  perDay: number[];
  /** The same total for the period right before. */
  prev: number;
}

export interface Pattern {
  id: 'energy' | 'timeOfDay' | 'skipDay' | 'money' | 'sleepTasks' | 'waterTasks' | 'walkSleep';
  title: string;
  text: string;
  /** How much data this rests on. Always shown with the pattern. */
  basis: string;
}

export interface Insights {
  period: InsightPeriod;
  start: string;
  end: string;
  tasksDone: Metric;
  focusMin: Metric;
  spent: Metric;
  /** Days in the period closed with Daily Reset. */
  closedDays: number;
  /** Days in the period with anything recorded. */
  activeDays: number;
  skipTotal: number;
  skipReasons: Array<{ reason: SkipReason; count: number }>;
  patterns: Pattern[];
  /** Days with anything recorded in the pattern window: how much there is to find patterns in. */
  patternDays: number;
}

export interface InsightsInput {
  tasks: Task[]; skips: SkipRecord[]; focus: FocusSession[]; expenses: Expense[]; records: DayRecord[];
  today: string; period: InsightPeriod;
  /** Water, sleep, steps and the rest, for the last PATTERN_DAYS. */
  log?: ModuleDay[];
}

const dayOf = (iso: string | null): string | null => (iso ? localDay(new Date(iso)) : null);
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const taskCount = (n: number) => `${fmt(n)} ${n === 1 ? 'task' : 'tasks'}`;
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Sum a value per day over [from, to], returned as one number per day. */
function perDay<T>(items: T[], dayFn: (x: T) => string | null, valFn: (x: T) => number, from: string, to: string): number[] {
  const out: number[] = [];
  const map = new Map<string, number>();
  for (const x of items) {
    const d = dayFn(x);
    if (d && d >= from && d <= to) map.set(d, (map.get(d) ?? 0) + valFn(x));
  }
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(map.get(d) ?? 0);
  return out;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const money = (n: number) => Math.round(n * 100) / 100;

const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const PARTS = [
  { name: 'morning', hours: 'before 12', test: (h: number) => h >= 5 && h < 12 },
  { name: 'afternoon', hours: '12 to 5', test: (h: number) => h >= 12 && h < 17 },
  { name: 'evening', hours: '5 to 10', test: (h: number) => h >= 17 && h < 22 },
  { name: 'night', hours: 'after 10', test: (h: number) => h >= 22 || h < 5 },
];

export function buildInsights(input: InsightsInput): Insights {
  const { tasks, skips, focus, expenses, records, today, period } = input;
  const start = addDays(today, -(period - 1));
  const prevStart = addDays(start, -period);
  const prevEnd = addDays(start, -1);

  const doneTasks = tasks.filter((t) => t.status === 'done' && t.completedAt);
  const doneDay = (t: Task) => dayOf(t.completedAt);
  const metric = <T,>(items: T[], dayFn: (x: T) => string | null, valFn: (x: T) => number, round = false): Metric => {
    const days = perDay(items, dayFn, valFn, start, today);
    const prev = sum(perDay(items, dayFn, valFn, prevStart, prevEnd));
    return { total: round ? money(sum(days)) : sum(days), perDay: days, prev: round ? money(prev) : prev };
  };

  const inWindow = (d: string | null, from: string, to: string) => !!d && d >= from && d <= to;
  const activeIn = (from: string, to: string): Set<string> => {
    const s = new Set<string>();
    const add = (d: string | null) => { if (inWindow(d, from, to)) s.add(d!); };
    doneTasks.forEach((t) => add(doneDay(t)));
    skips.forEach((r) => add(dayOf(r.createdAt)));
    focus.forEach((f) => add(dayOf(f.startedAt)));
    expenses.forEach((e) => add(e.day));
    records.forEach((r) => add(r.day));
    input.log?.forEach((d) => { if (hasEntry(d)) add(d.day); });
    return s;
  };

  const byReason = new Map<SkipReason, number>();
  for (const r of skips) if (inWindow(dayOf(r.createdAt), start, today)) byReason.set(r.reason, (byReason.get(r.reason) ?? 0) + 1);
  const skipReasons = [...byReason.entries()].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason));

  const patternFrom = addDays(today, -(PATTERN_DAYS - 1));
  return {
    period, start, end: today,
    tasksDone: metric(doneTasks, doneDay, () => 1),
    focusMin: metric(focus, (f) => dayOf(f.startedAt), (f) => f.minutes),
    spent: metric(expenses, (e) => e.day, (e) => e.amount, true),
    closedDays: records.filter((r) => inWindow(r.day, start, today)).length,
    activeDays: activeIn(start, today).size,
    skipTotal: sum(skipReasons.map((r) => r.count)),
    skipReasons,
    patterns: [
      ...findPatterns({ doneTasks, skips, expenses, records, today, from: patternFrom }),
      ...acrossModules((input.log ?? []).filter((d) => d.day >= patternFrom && d.day <= today), doneTasks, today),
    ],
    patternDays: activeIn(patternFrom, today).size,
  };
}

/** Thresholds are deliberate: a pattern is only shown once there is enough behind it to mean something. */
function findPatterns(a: { doneTasks: Task[]; skips: SkipRecord[]; expenses: Expense[]; records: DayRecord[]; today: string; from: string }): Pattern[] {
  const { today, from } = a;
  const out: Pattern[] = [];
  const done = a.doneTasks.filter((t) => inRange(dayOf(t.completedAt), from, today));

  // Energy: tasks finished on low-energy days against high-energy days.
  const doneByDay = new Map<string, number>();
  for (const t of done) { const d = dayOf(t.completedAt)!; doneByDay.set(d, (doneByDay.get(d) ?? 0) + 1); }
  const withEnergy = a.records.filter((r) => r.energy !== null && inRange(r.day, from, today));
  const low = withEnergy.filter((r) => r.energy! <= 2).map((r) => doneByDay.get(r.day) ?? 0);
  const high = withEnergy.filter((r) => r.energy! >= 4).map((r) => doneByDay.get(r.day) ?? 0);
  if (low.length >= 3 && high.length >= 3) {
    const l = round1(avg(low)), h = round1(avg(high));
    out.push({
      id: 'energy', title: 'Energy and output',
      text: Math.abs(l - h) < 0.5
        ? `You finished about the same on low-energy days (${taskCount(l)}) and high-energy days (${fmt(h)}).`
        : `On days you logged low energy you finished ${taskCount(l)} on average. On high-energy days, ${fmt(h)}.`,
      basis: `Based on ${low.length + high.length} days with energy logged (${low.length} low, ${high.length} high). A pattern, not a cause.`,
    });
  }

  // Time of day: when finished tasks tend to get done.
  if (done.length >= 10) {
    const counts = PARTS.map((p) => ({ ...p, n: done.filter((t) => p.test(new Date(t.completedAt!).getHours())).length }));
    const top = [...counts].sort((x, y) => y.n - x.n)[0]!;
    if (top.n / done.length >= 0.4) {
      out.push({
        id: 'timeOfDay', title: 'Time of day',
        text: `${top.n} of your ${done.length} finished tasks were done in the ${top.name} (${top.hours}).`,
        basis: `Based on ${done.length} finished tasks in the last ${PATTERN_DAYS} days.`,
      });
    }
  }

  // Skips by weekday.
  const skipsIn = a.skips.filter((r) => inRange(dayOf(r.createdAt), from, today));
  if (skipsIn.length >= 6) {
    const byDay = new Array<number>(7).fill(0);
    for (const r of skipsIn) byDay[new Date(dayOf(r.createdAt)! + 'T00:00:00Z').getUTCDay()]!++;
    const max = Math.max(...byDay);
    const dayIdx = byDay.indexOf(max);
    if (max >= 3 && max / skipsIn.length >= 0.4) {
      out.push({
        id: 'skipDay', title: 'Skips by day',
        text: `Skips cluster on ${WEEKDAYS[dayIdx]}: ${max} of ${skipsIn.length}.`,
        basis: `Based on ${skipsIn.length} skips in the last ${PATTERN_DAYS} days.`,
      });
    }
  }

  // Where the money goes.
  const spend = a.expenses.filter((e) => inRange(e.day, from, today));
  if (spend.length >= 5) {
    const total = sum(spend.map((e) => e.amount));
    const byCat = new Map<string, number>();
    for (const e of spend) byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
    const [cat, amt] = [...byCat.entries()].sort((x, y) => y[1] - x[1])[0]!;
    if (total > 0 && amt / total >= 0.4) {
      out.push({
        id: 'money', title: 'Where money goes',
        text: `${cat} is ${Math.round((amt / total) * 100)}% of what you logged (${inr(amt)} of ${inr(total)}).`,
        basis: `Based on ${spend.length} expenses over ${new Set(spend.map((e) => e.day)).size} days.`,
      });
    }
  }
  return out;
}

const inRange = (d: string | null, from: string, to: string) => !!d && d >= from && d <= to;

/** A pattern between two modules needs this many days with both, and this many on each side. */
const BOTH_DAYS = 14;
const EACH_SIDE = 5;
const SHORT_NIGHT_MIN = 390;

function split<T>(items: T[], test: (x: T) => boolean): [T[], T[]] | null {
  const yes = items.filter(test), no = items.filter((x) => !test(x));
  return items.length >= BOTH_DAYS && yes.length >= EACH_SIDE && no.length >= EACH_SIDE ? [yes, no] : null;
}

const basisOf = (all: number, a: string, b: string) => `Based on ${all} days (${a}, ${b}). A pattern, not a cause.`;

/** Sleep, water and walking against what else happened that day. */
function acrossModules(log: ModuleDay[], doneTasks: Task[], today: string): Pattern[] {
  const out: Pattern[] = [];
  const doneByDay = new Map<string, number>();
  for (const t of doneTasks) { const d = dayOf(t.completedAt)!; doneByDay.set(d, (doneByDay.get(d) ?? 0) + 1); }
  const firstTask = [...doneByDay.keys()].sort()[0];
  // Finished days only, from when tasks were first used.
  const withTasks = firstTask ? log.filter((d) => d.day >= firstTask && d.day < today) : [];
  const done = (days: ModuleDay[]) => round1(avg(days.map((d) => doneByDay.get(d.day) ?? 0)));

  const sleep = split(withTasks.filter((d) => d.sleep !== null), (d) => d.sleep! < SHORT_NIGHT_MIN);
  if (sleep) {
    const [short, other] = sleep;
    const s = done(short), o = done(other);
    out.push({
      id: 'sleepTasks', title: 'Sleep and tasks',
      text: Math.abs(s - o) < 0.5
        ? `You finished about the same after under 6.5 hours of sleep (${taskCount(s)}) as after more (${fmt(o)}).`
        : `On days you slept under 6.5 hours you finished ${taskCount(s)} on average. On other days, ${fmt(o)}.`,
      basis: basisOf(short.length + other.length, `${short.length} short nights`, `${other.length} longer`),
    });
  }

  const water = split(withTasks.filter((d) => d.water !== null), (d) => d.waterMet);
  if (water) {
    const [met, not] = water;
    const m = done(met), n = done(not);
    if (Math.abs(m - n) >= 0.5) {
      out.push({
        id: 'waterTasks', title: 'Water and tasks',
        text: `On days you reached your water target you finished ${taskCount(m)} on average. On other days, ${fmt(n)}.`,
        basis: basisOf(met.length + not.length, `${met.length} on target`, `${not.length} under`),
      });
    }
  }

  // Walking on one day against the sleep of the night that followed.
  const byDay = new Map(log.map((d) => [d.day, d]));
  const pairs = log.flatMap((d) => {
    const night = byDay.get(addDays(d.day, 1))?.sleep;
    return d.steps !== null && night !== null && night !== undefined ? [{ met: d.stepsMet, night }] : [];
  });
  const walk = split(pairs, (p) => p.met);
  if (walk) {
    const [met, not] = walk;
    const m = Math.round(avg(met.map((p) => p.night))), n = Math.round(avg(not.map((p) => p.night)));
    if (Math.abs(m - n) >= 15) {
      out.push({
        id: 'walkSleep', title: 'Walking and sleep',
        text: `After days you reached your step goal you slept ${durationLabel(m)} on average. After other days, ${durationLabel(n)}.`,
        basis: basisOf(met.length + not.length, `${met.length} on goal`, `${not.length} under`),
      });
    }
  }
  return out;
}

/** "+2 vs the 7 days before", "same as the 7 days before". Says nothing when neither period has data. */
export function periodDelta(now: number, before: number, period: InsightPeriod, format: (n: number) => string = String): string | null {
  if (now === 0 && before === 0) return null;
  const d = money(now - before);
  const vs = `vs the ${period} days before`;
  if (d === 0) return `same as the ${period} days before`;
  return `${d > 0 ? '+' : '-'}${format(Math.abs(d))} ${vs}`;
}
