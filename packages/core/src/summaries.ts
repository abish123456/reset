/**
 * Weekly and monthly views of the health, travel and office records, read from the stored settings.
 * A day with nothing recorded is "not known", never zero, so averages rest only on real entries.
 */
import { addDays, localDay } from './dates';
import { dayType, workedMin, type OfficeDay } from './office';
import { durationLabel, mergeSleepSettings, sleepKey, sleepStats, sleptMin, type Consistency, type SleepNight, type SleepSettings } from './sleep';
import { allTrips, travelTotals } from './travel';
import { daySteps, mergeWalkSettings, stepGoal, stepsKey, walkedMin, walksOn, type WalkSettings } from './walking';
import { drinksOn, mergeWaterSettings, totalMl, volumeLabel, waterTarget, type WaterSettings } from './water';

export interface ModuleDay {
  day: string;
  water: number | null; // ml
  waterMet: boolean;
  sleep: number | null; // minutes
  sleepMet: boolean;
  steps: number | null;
  stepsMet: boolean;
  travel: number | null; // minutes
  worked: number | null; // minutes
}

type Settings = Record<string, unknown>;

const daysFrom = (from: string, to: string) => {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

const nightOn = (settings: Settings, day: string): SleepNight | null => {
  const n = settings[sleepKey(day)] as Partial<SleepNight> | null | undefined;
  return n?.bedAt && n.wakeAt ? (n as SleepNight) : null;
};

/** One row per day, oldest first. Goals are the ones set now. */
export function readLog(settings: Settings, from: string, to: string): ModuleDay[] {
  const water = mergeWaterSettings(settings['water.settings'] as Partial<WaterSettings> | undefined);
  const walking = mergeWalkSettings(settings['walk.settings'] as Partial<WalkSettings> | undefined);
  const sleepGoal = mergeSleepSettings(settings['sleep.settings'] as Partial<SleepSettings> | undefined).goalMin;
  const travelled = new Map<string, number>();
  for (const t of allTrips(settings)) {
    const day = localDay(new Date(t.leftAt));
    travelled.set(day, (travelled.get(day) ?? 0) + travelTotals([t]).minutes);
  }
  return daysFrom(from, to).map((day) => {
    const drunk = totalMl(drinksOn(settings, day));
    const walks = walksOn(settings, day);
    const steps = daySteps(settings[stepsKey(day)] as number | undefined, walks).steps;
    const night = nightOn(settings, day);
    const slept = night ? sleptMin(night) : null;
    return {
      day,
      water: drunk > 0 ? drunk : null,
      waterMet: drunk >= waterTarget(water, day, walkedMin(walks)).ml,
      sleep: slept,
      sleepMet: slept !== null && slept >= sleepGoal,
      steps: steps > 0 ? steps : null,
      stepsMet: steps >= stepGoal(walking),
      travel: travelled.get(day) ?? null,
      worked: workedMin(settings[`office:${day}`] as OfficeDay | undefined),
    };
  });
}

export const hasEntry = (d: ModuleDay) => [d.water, d.sleep, d.steps, d.travel, d.worked].some((v) => v !== null);

export type AreaId = 'water' | 'sleep' | 'steps' | 'travel' | 'work';

export interface AreaSummary {
  id: AreaId;
  title: string;
  value: string;
  /** What the value is per, such as "a day". */
  per: string;
  detail: string;
  /** Against the period before; null when either has nothing. */
  change: string | null;
  better: boolean;
  /** Days with something recorded. */
  days: number;
  /** Days the goal was met, or null for an area with no goal. */
  met: number | null;
  perDay: number[];
}

const AREAS: Array<{
  id: AreaId; title: string; value: (d: ModuleDay) => number | null; met: ((d: ModuleDay) => boolean) | null;
  format: (n: number) => string; a: string; moreIsBetter: boolean;
}> = [
  { id: 'water', title: 'Water', value: (d) => d.water, met: (d) => d.waterMet, format: (n) => volumeLabel(Math.round(n / 10) * 10), a: 'a day', moreIsBetter: true },
  { id: 'sleep', title: 'Sleep', value: (d) => d.sleep, met: (d) => d.sleepMet, format: (n) => durationLabel(Math.round(n)), a: 'a night', moreIsBetter: true },
  { id: 'steps', title: 'Steps', value: (d) => d.steps, met: (d) => d.stepsMet, format: (n) => Math.round(n).toLocaleString('en-IN'), a: 'a day', moreIsBetter: true },
  { id: 'travel', title: 'Travel', value: (d) => d.travel, met: null, format: (n) => durationLabel(Math.round(n)), a: 'on a day you travel', moreIsBetter: false },
  { id: 'work', title: 'At work', value: (d) => d.worked, met: null, format: (n) => durationLabel(Math.round(n)), a: 'a day at work', moreIsBetter: false },
];

const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** `log` must cover two periods, ending today. */
export function areaSummaries(log: ModuleDay[], today: string, period: number): AreaSummary[] {
  const start = addDays(today, -(period - 1));
  const before = addDays(start, -period);
  const now = log.filter((d) => d.day >= start && d.day <= today);
  const then = log.filter((d) => d.day >= before && d.day < start);
  return AREAS.flatMap((a) => {
    // Today is not over, so a goal not reached yet is not counted against it.
    const counted = now.filter((d) => a.value(d) !== null && !(d.day === today && a.met && !a.met(d) && a.id !== 'sleep'));
    if (!counted.length) return [];
    const avg = average(counted.map((d) => a.value(d)!));
    const earlier = then.map(a.value).filter((v): v is number => v !== null);
    const diff = earlier.length ? avg - average(earlier) : null;
    const met = a.met ? counted.filter(a.met).length : null;
    const days = counted.length;
    const dayWord = a.id === 'sleep' ? (days === 1 ? 'night' : 'nights') : days === 1 ? 'day' : 'days';
    const same = diff !== null && a.format(Math.abs(diff)) === a.format(0);
    return [{
      id: a.id,
      title: a.title,
      value: a.format(avg),
      per: a.a,
      detail: met === null ? `${days} ${dayWord} recorded` : `Goal met on ${met} of ${days} ${dayWord}`,
      change: diff === null ? null : same ? `same as the ${period} days before` : `${diff > 0 ? '+' : '-'}${a.format(Math.abs(diff))} vs the ${period} days before`,
      better: diff !== null && !same && a.moreIsBetter && diff > 0,
      days,
      met,
      perDay: now.map((d) => a.value(d) ?? 0),
    }];
  });
}

const TIPS: Partial<Record<AreaId, string>> = {
  water: 'Try one glass as soon as you get up.',
  sleep: 'Try starting to wind down 15 minutes earlier.',
  steps: 'Try one 10 minute walk after lunch.',
};

/** One small thing to try: the goal met least often, once it has three days behind it. */
export function oneThing(areas: AreaSummary[]): string | null {
  const weak = areas
    .filter((a) => a.met !== null && a.days >= 3 && a.met / a.days < 0.8 && TIPS[a.id])
    .sort((a, b) => a.met! / a.days - b.met! / b.days)[0];
  return weak ? `${weak.title}: goal met on ${weak.met} of ${weak.days}. ${TIPS[weak.id]}` : null;
}

export interface MonthDetail {
  /** Counts of days marked in Office, plus leave. Null if none. */
  attendance: { office: number; wfh: number; halfDay: number; leave: number; holiday: number } | null;
  sleepNights: number;
  /** Needs at least three nights. */
  consistency: Consistency | null;
  travel: ReturnType<typeof travelTotals>;
}

export function monthDetail(settings: Settings, officeDays: number[], leaveDays: string[], today: string, period: number): MonthDetail {
  const days = daysFrom(addDays(today, -(period - 1)), today);
  const attendance = { office: 0, wfh: 0, halfDay: 0, leave: 0, holiday: 0 };
  for (const day of days) {
    const record = settings[`office:${day}`] as OfficeDay | undefined;
    if (!record && !leaveDays.includes(day)) continue;
    const type = dayType(day, record, officeDays, leaveDays);
    if (type === 'office') attendance.office++;
    else if (type === 'wfh') attendance.wfh++;
    else if (type === 'half-day') attendance.halfDay++;
    else if (type === 'leave') attendance.leave++;
    else if (type === 'holiday') attendance.holiday++;
  }
  const nights = days.map((d) => nightOn(settings, d)).filter((n): n is SleepNight => !!n);
  return {
    attendance: Object.values(attendance).some((n) => n > 0) ? attendance : null,
    sleepNights: nights.length,
    consistency: sleepStats(nights, 0).consistency,
    travel: travelTotals(allTrips(settings).filter((t) => days.includes(localDay(new Date(t.leftAt))))),
  };
}
