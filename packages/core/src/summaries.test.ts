import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { buildInsights } from './insights';
import { areaSummaries, monthDetail, oneThing, readLog } from './summaries';
import type { Task } from './types';

const today = '2026-12-22';
const local = (day: string, h: number, m = 0) => new Date(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`).toISOString();
const drink = (day: string, ml: number) => ({ [`drink:${day}:a`]: { at: local(day, 9), ml } });
/** In bed at 22:45 the evening before, so waking at 07:00 is 8 hours asleep. */
const night = (day: string, wakeHour = 7) => ({ [`sleep:${day}`]: { bedAt: local(addDays(day, -1), 22, 45), wakeAt: local(day, wakeHour) } });
const done = (day: string, n: number): Task[] => Array.from({ length: n }, (_, i) => ({
  id: `${day}-${i}`, title: 't', projectId: null, status: 'done' as const, big: false, essential: false, estimateMin: null, minimumVersion: null,
  dueDate: null, startTime: null, workedSec: 0, missed: false, doneMinimum: false, parked: false, createdAt: local(day, 8), completedAt: local(day, 14), updatedAt: local(day, 14),
}));
const log = (settings: Record<string, unknown>) => readLog(settings, addDays(today, -59), today);

describe('weekly and monthly views', () => {
  it('averages only the days with an entry, and leaves an unfinished today out', () => {
    const settings = { ...drink(addDays(today, -1), 2200), ...drink(addDays(today, -2), 1000), ...drink(today, 250), ...drink(addDays(today, -8), 1200) };
    const [water] = areaSummaries(log(settings), today, 7);
    expect(water).toMatchObject({ id: 'water', value: '1.6 L', per: 'a day', detail: 'Goal met on 1 of 2 days', change: '+400 ml vs the 7 days before', better: true });
    expect(water!.perDay).toHaveLength(7);
  });

  it('counts today once its goal is reached', () => {
    const [water] = areaSummaries(log(drink(today, 3000)), today, 7);
    expect(water!.detail).toBe('Goal met on 1 of 1 day');
    expect(water!.change).toBeNull();
  });

  it('covers sleep, steps, travel and work hours', () => {
    const d = addDays(today, -1);
    const settings = {
      ...night(d), [`steps:${d}`]: 7000,
      [`trip:${d}:x`]: { from: 'home', to: 'office', mode: 'bus', leftAt: local(d, 9), arrivedAt: local(d, 9, 40), km: null },
      [`office:${d}`]: { type: 'office', in: '09:00', out: '18:00', breakMin: 60, start: null, end: null },
    };
    expect(areaSummaries(log(settings), today, 7).map((a) => [a.id, `${a.value} ${a.per}`])).toEqual([
      ['sleep', '8 h a night'], ['steps', '7,000 a day'], ['travel', '40 min on a day you travel'], ['work', '8 h a day at work'],
    ]);
  });

  it('suggests one thing for the goal met least, after three days', () => {
    const settings: Record<string, unknown> = {};
    for (let i = 1; i <= 3; i++) Object.assign(settings, drink(addDays(today, -i), 500), night(addDays(today, -i)));
    expect(oneThing(areaSummaries(log(settings), today, 7))).toBe('Water: goal met on 0 of 3. Try one glass as soon as you get up.');
    expect(oneThing(areaSummaries(log(drink(addDays(today, -1), 500)), today, 7))).toBeNull();
  });

  it('gives attendance, sleep steadiness and travel by mode for a month', () => {
    const settings: Record<string, unknown> = {
      'office:2026-12-21': { type: 'wfh', in: null, out: null, breakMin: 0, start: null, end: null },
      'trip:2026-12-21:x': { from: 'home', to: 'office', mode: 'car', leftAt: local('2026-12-21', 9), arrivedAt: local('2026-12-21', 9, 30), km: 5 },
    };
    for (let i = 0; i < 3; i++) Object.assign(settings, night(addDays(today, -i)));
    const m = monthDetail(settings, [1, 2, 3, 4, 5], ['2026-12-18'], today, 30);
    expect(m.attendance).toEqual({ office: 0, wfh: 1, halfDay: 0, leave: 1, holiday: 0 });
    expect(m.consistency).toBe('steady');
    expect(m.travel.byMode).toEqual([{ mode: 'car', trips: 1, minutes: 30, km: 5 }]);
    expect(monthDetail({}, [1], [], today, 30).attendance).toBeNull();
  });

  const insights = (settings: Record<string, unknown>, tasks: Task[]) => buildInsights({ tasks, skips: [], focus: [], expenses: [], records: [], today, period: 7, log: log(settings) });

  it('finds a pattern between sleep and tasks only with 14 days and 5 on each side', () => {
    const settings: Record<string, unknown> = {};
    const tasks: Task[] = [];
    for (let i = 1; i <= 14; i++) {
      const day = addDays(today, -i);
      const short = i <= 5;
      Object.assign(settings, night(day, short ? 5 : 7));
      tasks.push(...done(day, short ? 1 : 3));
    }
    const found = insights(settings, tasks).patterns.find((p) => p.id === 'sleepTasks');
    expect(found?.text).toBe('On days you slept under 6.5 hours you finished 1 task on average. On other days, 3.');
    expect(found?.basis).toBe('Based on 14 days (5 short nights, 9 longer). A pattern, not a cause.');
    delete settings[`sleep:${addDays(today, -14)}`];
    expect(insights(settings, tasks).patterns.some((p) => p.id === 'sleepTasks')).toBe(false);
  });

  it('counts a day with only a drink as something recorded', () => {
    expect(insights(drink(addDays(today, -1), 250), []).activeDays).toBe(1);
  });
});
