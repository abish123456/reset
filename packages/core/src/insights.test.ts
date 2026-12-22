import { describe, expect, it } from 'vitest';
import { addDays, buildInsights, periodDelta, type DayRecord, type Expense, type SkipRecord, type Task } from './index';

const today = '2026-12-22';
const task = (id: string, completedLocal: [string, number] | null, o: Partial<Task> = {}): Task => {
  const completedAt = completedLocal ? new Date(`${completedLocal[0]}T${String(completedLocal[1]).padStart(2, '0')}:30:00`).toISOString() : null;
  return {
    id, title: id, projectId: null, status: completedAt ? 'done' : 'pending', big: false, essential: false, estimateMin: null,
    minimumVersion: null, dueDate: null, startTime: null, workedSec: 0, missed: false, doneMinimum: false, parked: false,
    createdAt: '2026-11-01T08:00:00Z', completedAt, updatedAt: '2026-11-01T08:00:00Z', ...o,
  };
};
const skip = (id: string, day: string, reason: SkipRecord['reason'] = 'Tired'): SkipRecord => ({ id, taskId: null, reason, createdAt: new Date(`${day}T12:00:00`).toISOString() });
const rec = (day: string, energy: DayRecord['energy']): DayRecord => ({ day, win: '', energy, priorities: [], closedAt: `${day}T21:00:00Z` });
const exp = (id: string, day: string, amount: number, category: Expense['category'] = 'Food and drink'): Expense => ({ id, title: id, category, pay: 'UPI', amount, day, createdAt: `${day}T08:00:00Z` });
const base = { tasks: [] as Task[], skips: [] as SkipRecord[], focus: [], expenses: [] as Expense[], records: [] as DayRecord[], today, period: 7 as const };

describe('period totals', () => {
  it('counts per day, oldest first, over the period', () => {
    const i = buildInsights({ ...base, tasks: [task('a', [today, 9]), task('b', [today, 10]), task('c', [addDays(today, -6), 9]), task('old', [addDays(today, -7), 9])] });
    expect(i.start).toBe(addDays(today, -6));
    expect(i.tasksDone.perDay).toHaveLength(7);
    expect(i.tasksDone.perDay[0]).toBe(1);
    expect(i.tasksDone.perDay[6]).toBe(2);
    expect(i.tasksDone.total).toBe(3);
    expect(i.tasksDone.prev).toBe(1); // the one from 7 days ago
  });
  it('month period covers 30 days and compares with the 30 before', () => {
    const i = buildInsights({ ...base, period: 30, tasks: [task('a', [addDays(today, -29), 9]), task('b', [addDays(today, -30), 9]), task('c', [addDays(today, -59), 9]), task('d', [addDays(today, -60), 9])] });
    expect(i.tasksDone.perDay).toHaveLength(30);
    expect(i.tasksDone.total).toBe(1);
    expect(i.tasksDone.prev).toBe(2);
  });
  it('sums focus minutes and spending, and rounds money', () => {
    const i = buildInsights({
      ...base,
      focus: [{ id: 'f', taskId: null, title: 'x', minutes: 25, startedAt: new Date(`${today}T10:00:00`).toISOString() }],
      expenses: [exp('a', today, 10.1), exp('b', today, 20.2)],
    });
    expect(i.focusMin.total).toBe(25);
    expect(i.spent.total).toBe(30.3);
  });
  it('is empty and calm with no data at all', () => {
    const i = buildInsights(base);
    expect(i.tasksDone.total).toBe(0);
    expect(i.activeDays).toBe(0);
    expect(i.patterns).toEqual([]);
    expect(i.skipReasons).toEqual([]);
  });
  it('counts active and closed days once each', () => {
    const i = buildInsights({ ...base, tasks: [task('a', [today, 9]), task('b', [today, 11])], records: [rec(today, 3), rec(addDays(today, -1), 2)], expenses: [exp('e', addDays(today, -3), 5)] });
    expect(i.activeDays).toBe(3);
    expect(i.closedDays).toBe(2);
  });
});

describe('why you skip', () => {
  it('ranks reasons inside the period only', () => {
    const i = buildInsights({ ...base, skips: [skip('1', today), skip('2', today), skip('3', today, 'Busy'), skip('x', addDays(today, -20), 'Forgot')] });
    expect(i.skipTotal).toBe(3);
    expect(i.skipReasons).toEqual([{ reason: 'Tired', count: 2 }, { reason: 'Busy', count: 1 }]);
  });
});

describe('periodDelta', () => {
  it('says nothing when both periods are empty', () => expect(periodDelta(0, 0, 7)).toBeNull());
  it('words the change plainly', () => {
    expect(periodDelta(5, 3, 7)).toBe('+2 vs the 7 days before');
    expect(periodDelta(2, 5, 30)).toBe('-3 vs the 30 days before');
    expect(periodDelta(4, 4, 7)).toBe('same as the 4 days before'.replace('4 days', '7 days'));
  });
  it('formats with a custom formatter', () => expect(periodDelta(150, 100, 7, (n) => `₹${n}`)).toBe('+₹50 vs the 7 days before'));
});

describe('patterns need enough data', () => {
  const days = (n: number, from = 1) => Array.from({ length: n }, (_, i) => addDays(today, -(i + from)));

  it('energy: shown only with 3 low and 3 high days', () => {
    const lows = days(3), highs = days(3, 4);
    const tasks = [...lows.map((d, i) => task(`l${i}`, [d, 9])), ...highs.flatMap((d, i) => [task(`h${i}a`, [d, 9]), task(`h${i}b`, [d, 10]), task(`h${i}c`, [d, 11]), task(`h${i}d`, [d, 12])])];
    const records = [...lows.map((d) => rec(d, 1)), ...highs.map((d) => rec(d, 5))];
    const p = buildInsights({ ...base, tasks, records }).patterns.find((x) => x.id === 'energy');
    expect(p?.text).toBe('On days you logged low energy you finished 1 task on average. On high-energy days, 4.');
    expect(p?.basis).toContain('6 days with energy logged (3 low, 3 high)');
    expect(p?.basis).toContain('not a cause');
    const fewer = buildInsights({ ...base, tasks, records: records.slice(1) }).patterns.find((x) => x.id === 'energy');
    expect(fewer).toBeUndefined();
  });
  it('energy: says so when there is no real difference', () => {
    const lows = days(3), highs = days(3, 4);
    const tasks = [...lows, ...highs].map((d, i) => task(`t${i}`, [d, 9]));
    const records = [...lows.map((d) => rec(d, 2)), ...highs.map((d) => rec(d, 4))];
    expect(buildInsights({ ...base, tasks, records }).patterns[0]?.text).toContain('about the same');
  });
  it('energy: middle energy days are ignored', () => {
    const d = days(6);
    const records = d.map((x) => rec(x, 3));
    expect(buildInsights({ ...base, records }).patterns).toEqual([]);
  });
  it('time of day: needs 10 finished tasks and a clear lead', () => {
    const afternoon = days(8).map((d, i) => task(`a${i}`, [d, 14]));
    const other = [task('m1', [days(1)[0]!, 9]), task('e1', [days(1)[0]!, 19])];
    const p = buildInsights({ ...base, tasks: [...afternoon, ...other] }).patterns.find((x) => x.id === 'timeOfDay');
    expect(p?.text).toBe('8 of your 10 finished tasks were done in the afternoon (12 to 5).');
    expect(p?.basis).toBe('Based on 10 finished tasks in the last 60 days.');
    expect(buildInsights({ ...base, tasks: afternoon.slice(0, 5) }).patterns).toEqual([]);
    const spread = [...days(3).map((d, i) => task(`s${i}`, [d, 9])), ...days(3).map((d, i) => task(`t${i}`, [d, 14])), ...days(3).map((d, i) => task(`u${i}`, [d, 19])), task('n', [days(1)[0]!, 23])];
    expect(buildInsights({ ...base, tasks: spread }).patterns.find((x) => x.id === 'timeOfDay')).toBeUndefined();
  });
  it('skip days: needs 6 skips with a weekday holding at least 3 and 40%', () => {
    // 2026-12-21 is a Monday
    const mondays = ['2026-12-21', '2026-12-14', '2026-12-07'].map((d, i) => skip(`m${i}`, d));
    const others = [skip('t', '2026-12-16'), skip('f', '2026-12-18'), skip('s', '2026-12-19')];
    const p = buildInsights({ ...base, skips: [...mondays, ...others] }).patterns.find((x) => x.id === 'skipDay');
    expect(p?.text).toBe('Skips cluster on Mondays: 3 of 6.');
    expect(buildInsights({ ...base, skips: [...mondays, ...others.slice(0, 2)] }).patterns).toEqual([]);
  });
  it('money: needs 5 expenses and one category at 40% or more', () => {
    const ex = [exp('a', today, 300), exp('b', today, 300), exp('c', addDays(today, -1), 100), exp('d', addDays(today, -1), 100, 'Transport'), exp('e', addDays(today, -2), 100, 'Bills')];
    const p = buildInsights({ ...base, expenses: ex }).patterns.find((x) => x.id === 'money');
    expect(p?.text).toBe('Food and drink is 78% of what you logged (₹700 of ₹900).');
    expect(p?.basis).toBe('Based on 5 expenses over 3 days.');
    expect(buildInsights({ ...base, expenses: ex.slice(0, 4) }).patterns).toEqual([]);
  });
  it('patterns look back 60 days whatever the period, and ignore older data', () => {
    const old = addDays(today, -61);
    const ex = Array.from({ length: 6 }, (_, i) => exp(`o${i}`, old, 100));
    expect(buildInsights({ ...base, period: 7, expenses: ex }).patterns).toEqual([]);
    const recent = Array.from({ length: 6 }, (_, i) => exp(`r${i}`, addDays(today, -40), 100));
    expect(buildInsights({ ...base, period: 7, expenses: recent }).patterns).toHaveLength(1);
  });
  it('reports how many days of data the patterns rest on', () => {
    const i = buildInsights({ ...base, tasks: [task('a', [today, 9]), task('b', [addDays(today, -30), 9])] });
    expect(i.patternDays).toBe(2);
  });
});
