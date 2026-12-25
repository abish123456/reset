import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  bigThree, createSqlRepo, dueOccurrences, flushDue, habitRecord, habitsKept, isLapsed, mergeSettings, parseQuickAdd, pickWhatNow,
  planCloseDay, planFreshStart, planNotifications, ruleFor, setRepeat, splitTasks,
  type PlanContext, type SqlDriver, type Task,
} from './index';

// 2026-12-22 is a Tuesday.
const TODAY = '2026-12-22';
const task = (o: Partial<Task> = {}): Task => ({
  id: 'a', title: 'Walk', projectId: null, status: 'pending', big: false, essential: false, estimateMin: null, minimumVersion: null,
  dueDate: TODAY, startTime: null, workedSec: 0, missed: false, doneMinimum: false, parked: false,
  createdAt: '2026-12-22T03:00:00.000Z', completedAt: null, updatedAt: '2026-12-22T03:00:00.000Z', ...o,
});
const habit = (o: Partial<Task> = {}) => task({ repeat: 'daily', seriesId: 's', ...o });
const done = (day: string): Partial<Task> => ({ id: `s:${day}`, dueDate: day, status: 'done', completedAt: `${day}T06:00:00.000Z` });

describe('repeating tasks', () => {
  it('creates the next day with the same details and a predictable id', () => {
    const t = habit({ ...done(TODAY), startTime: '07:00', essential: true, workedSec: 300 });
    const [next] = dueOccurrences([t], '2026-12-23');
    expect(next).toMatchObject({ id: 's:2026-12-23', dueDate: '2026-12-23', status: 'pending', startTime: '07:00', essential: true, workedSec: 0, completedAt: null });
    // A second device working it out gets exactly the same record.
    expect(dueOccurrences([{ ...t }], '2026-12-23')[0]).toEqual(next);
    expect(dueOccurrences([t, next!], '2026-12-23')).toEqual([]);
  });

  it('follows weekdays and weekly rules', () => {
    const friday = habit({ dueDate: '2026-12-25', repeat: 'weekdays' });
    expect(dueOccurrences([friday], '2026-12-26')).toEqual([]); // Saturday
    expect(dueOccurrences([friday], '2026-12-28')).toHaveLength(1);
    expect(ruleFor('weekly', TODAY)).toBe('weekly:2');
    const weekly = habit({ repeat: 'weekly:2' });
    expect(dueOccurrences([weekly], '2026-12-23')).toEqual([]);
    expect(dueOccurrences([weekly], '2026-12-29')).toHaveLength(1);
  });

  it('never piles up: an unfinished day leaves the lists but stays in storage', () => {
    const old = habit({ dueDate: '2026-12-21', big: true, missed: true });
    const all = [old, ...dueOccurrences([old], TODAY)];
    expect(isLapsed(old, TODAY)).toBe(true);
    expect(splitTasks(all, TODAY).today.map((t) => t.id)).toEqual(['s:2026-12-22']);
    expect(bigThree(all, { badDay: false, today: TODAY }).map((t) => t.id)).toEqual(['s:2026-12-22']);
    expect(pickWhatNow([old], { badDay: false, today: TODAY })).toBeNull();
    expect(all).toHaveLength(2);
  });

  it('stops for good, and can be started again as a new series', () => {
    const ctx = { today: TODAY, now: new Date('2026-12-22T05:00:00Z'), newSeriesId: 'n' };
    const earlier = habit({ ...done('2026-12-21') });
    const stopped = setRepeat(habit(), null, ctx);
    expect(dueOccurrences([earlier, stopped], '2026-12-23')).toEqual([]);
    expect(isLapsed(stopped, '2026-12-23')).toBe(false); // now an ordinary task
    expect(setRepeat(stopped, 'daily', ctx).seriesId).toBe('n');
    expect(setRepeat(habit(), 'weekdays', ctx)).toMatchObject({ seriesId: 's', repeat: 'weekdays' });
  });

  it('is paused while parked', () => {
    expect(dueOccurrences([habit({ parked: true })], '2026-12-23')).toEqual([]);
  });

  it('is left alone by the Daily Reset and Fresh Start', () => {
    const all = [habit(), task({ id: 'b', title: 'Bank' })];
    const plan = planCloseDay(all, { choices: {}, win: '', energy: null, priorities: [] }, { today: TODAY, now: new Date('2026-12-22T15:00:00Z'), newId: () => 'x' });
    expect(plan.save.map((t) => t.id)).toEqual(['b']);
    expect(planFreshStart(all, new Date()).save.map((t) => t.id)).toEqual(['b']);
  });

  it('adds up all habits over some days', () => {
    const all = [habit(done('2026-12-19')), habit({ id: 'x', dueDate: '2026-12-20' }), habit(done('2026-12-21')), habit()];
    expect(habitsKept(all, '2026-12-16', TODAY, TODAY)).toEqual({ done: 2, due: 3 });
    expect(habitsKept(all, '2026-12-16', TODAY, TODAY, ['2026-12-20'])).toEqual({ done: 2, due: 2 });
    expect(habitsKept(all, '2026-12-09', '2026-12-15', TODAY)).toEqual({ done: 0, due: 0 });
    expect(habitsKept([task()], '2026-12-16', TODAY, TODAY)).toEqual({ done: 0, due: 0 });
  });

  it('counts the last week from when it began, not counting an unfinished today', () => {
    const all = [habit(done('2026-12-19')), habit({ id: 'x', dueDate: '2026-12-20' }), habit(done('2026-12-21')), habit()];
    expect(habitRecord(all, habit(), TODAY)).toEqual({ done: 2, due: 3 });
    expect(habitRecord(all, habit(), TODAY, ['2026-12-20'])).toEqual({ done: 2, due: 2 });
    expect(habitRecord([habit()], habit(), TODAY)).toEqual({ done: 0, due: 0 });
  });

  it('is read from quick add', () => {
    expect(parseQuickAdd('walk every day', undefined, TODAY)).toMatchObject({ kind: 'task', title: 'Walk', repeat: 'daily' });
    expect(parseQuickAdd('gym 30 min weekdays', undefined, TODAY)).toMatchObject({ title: 'Gym', repeat: 'weekdays', estimateMin: 30 });
    expect(parseQuickAdd('report every friday 1 hour', undefined, TODAY)).toMatchObject({ title: 'Report', repeat: 'weekly', dueDate: '2026-12-25', estimateMin: 60 });
    expect(parseQuickAdd('water plants daily', undefined, TODAY)).toMatchObject({ kind: 'task', title: 'Water plants' });
    expect(parseQuickAdd('daily standup', undefined, TODAY)).toMatchObject({ title: 'Daily standup', repeat: null });
  });

  it('survives the phone database', async () => {
    const db = new DatabaseSync(':memory:');
    const driver: SqlDriver = {
      async exec(sql) { db.exec(sql); },
      async run(sql, params = []) { db.prepare(sql).run(...params); },
      async all<T>(sql: string, params: ReadonlyArray<string | number | null> = []) { return db.prepare(sql).all(...params) as T[]; },
    };
    const repo = createSqlRepo(driver);
    await repo.init();
    await repo.saveTask(habit());
    await repo.saveTask(task({ id: 'b' }));
    const [a, b] = (await repo.listTasks()).sort((x, y) => x.id.localeCompare(y.id));
    expect(a).toMatchObject({ repeat: 'daily', seriesId: 's' });
    expect(b).not.toHaveProperty('repeat');
  });
});

describe('habit and water reminders', () => {
  const ctx = (o: Partial<PlanContext> = {}): PlanContext => ({
    now: new Date(2026, 11, 22, 8, 0), badDay: false, leaveDays: [], focusUntil: null, dayClosed: false,
    settings: mergeSettings({ dailyReset: false, weeklyReset: false }), ...o,
  });

  it('reminds about a habit on days that have no record yet', () => {
    const plan = planNotifications([habit({ startTime: '09:00' }), task({ id: 'b', startTime: '10:00', dueDate: '2026-12-24' })], ctx());
    const starts = plan.filter((p) => p.kind === 'reminder').map((p) => p.key);
    expect(starts).toEqual(['a:reminder:2026-12-22', 's:2026-12-23:reminder:2026-12-23', 's:2026-12-24:reminder:2026-12-24']);
  });

  const water = mergeSettings({ water: true, waterEveryHours: 3, waterFrom: '09:00', waterTo: '18:00', dailyReset: false, weeklyReset: false });
  const at = (plan: ReturnType<typeof planNotifications>, day: string) => plan.filter((p) => p.key.startsWith(`water:${day}`)).map((p) => p.key.slice(-5));

  it('spaces water through the day, and stops for today once the goal is reached', () => {
    const drunk = (drunkMl: number) => ({ drunkMl, targetMl: 2000, cupMl: 250, lastDrinkAt: null });
    const plan = planNotifications([], ctx({ settings: water, water: drunk(500) }));
    expect(at(plan, TODAY)).toEqual(['09:00', '12:00', '15:00', '18:00']);
    expect(plan[0]!.body).toBe('500 ml of 2 L so far today.');
    const full = planNotifications([], ctx({ settings: water, water: drunk(2000) }));
    expect(at(full, TODAY)).toEqual([]);
    expect(at(full, '2026-12-23')).toHaveLength(4);
  });

  it('is off unless asked for, and quiet on leave days', () => {
    expect(planNotifications([], ctx())).toEqual([]);
    expect(at(planNotifications([], ctx({ settings: water, leaveDays: [TODAY] })), TODAY)).toEqual([]);
  });

  it('keeps only the latest water line per day in the inbox', () => {
    const plan = planNotifications([], ctx({ settings: water }));
    const first = flushDue([], plan, new Date(2026, 11, 22, 9, 30));
    const second = flushDue(first.inbox, plan, new Date(2026, 11, 22, 15, 30));
    expect(second.inbox).toHaveLength(1);
    expect(second.inbox[0]).toMatchObject({ id: `water:${TODAY}`, go: 'water', unread: true });
    expect(flushDue(second.inbox, plan, new Date(2026, 11, 22, 15, 31)).changed).toBe(false);
  });
});
