import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  SCHEMA_V1, SCHEMA_V2, buildToday, createSqlRepo, formatDuration, formatTime, layoutBlocks, park, schedule, suggestSlot, toMinutes,
  tomorrowLoad, unschedule, type SkipRecord, type SqlDriver, type Task,
} from './index';

const task = (o: Partial<Task> & { id: string }): Task => ({
  title: o.id, projectId: null, status: 'pending', big: false, essential: false, estimateMin: null,
  minimumVersion: null, dueDate: null, workedSec: 0, missed: false, doneMinimum: false, startTime: null, parked: false,
  createdAt: '2026-12-20T08:00:00Z', completedAt: null, updatedAt: '2026-12-20T08:00:00Z', ...o,
});
const today = '2026-12-22';
const at = (h: number, m = 0) => new Date(2026, 11, 22, h, m).toISOString();
const skip = (taskId: string, reason: SkipRecord['reason'] = 'Tired'): SkipRecord => ({ id: `s-${taskId}`, taskId, reason, createdAt: at(17, 30) });

describe('time helpers', () => {
  it('converts between HH:MM and minutes', () => {
    expect(toMinutes('09:30')).toBe(570);
    expect(formatTime(570)).toBe('09:30');
    expect(formatTime(-5)).toBe('00:00');
    expect(formatTime(5000)).toBe('23:59');
  });
  it('formats durations', () => {
    expect([45, 60, 90, 120].map(formatDuration)).toEqual(['45m', '1h', '1h 30m', '2h']);
  });
});

describe('schedule operations', () => {
  const now = new Date(2026, 11, 22, 9);
  it('schedule sets the time, length and makes the task due today', () => {
    const t = schedule(task({ id: 'a', dueDate: '2026-12-20' }), '10:30', 45, today, now);
    expect(t).toMatchObject({ startTime: '10:30', estimateMin: 45, dueDate: today });
  });
  it('unschedule and park both clear the time', () => {
    const t = task({ id: 'a', startTime: '10:30' });
    expect(unschedule(t, now).startTime).toBeNull();
    expect(park(t, now)).toMatchObject({ startTime: null, parked: true });
  });
});

describe('plan vs reality', () => {
  it('puts scheduled tasks in the planned lane and unscheduled ones in the list', () => {
    const v = buildToday([
      task({ id: 'a', dueDate: today, startTime: '09:30', estimateMin: 120 }),
      task({ id: 'b', dueDate: today }), // no time
      task({ id: 'c', dueDate: '2026-12-23', startTime: '10:00', estimateMin: 30 }), // tomorrow
      task({ id: 'd', parked: true, startTime: '11:00' }),
    ], [], today);
    expect(v.planned.map((b) => [b.taskId, b.startMin, b.endMin])).toEqual([['a', 570, 690]]);
    expect(v.unscheduled.map((t) => t.id)).toEqual(['b']);
    expect(v.plannedMin).toBe(120);
  });

  it('a done task is recorded ending when it was ticked off', () => {
    const v = buildToday([task({ id: 'a', dueDate: today, startTime: '09:30', estimateMin: 60, status: 'done', completedAt: at(10, 42) })], [], today);
    expect(v.planned).toHaveLength(1);
    expect(v.recorded[0]).toMatchObject({ tone: 'ok', endMin: 10 * 60 + 42, sub: 'Done 10:42' });
    expect(v.plannedDone).toBe(1);
  });

  it('the day count includes finished tasks that never had a time', () => {
    const v = buildToday([
      task({ id: 'a', dueDate: today, status: 'done', completedAt: at(14, 2) }), // done, no time
      task({ id: 'b', dueDate: today, startTime: '14:45', estimateMin: 10 }), // planned, open
      task({ id: 'c', dueDate: today }), // waiting for a time
      task({ id: 'd', dueDate: '2026-12-23' }), // tomorrow: not counted
      task({ id: 'e', parked: true, dueDate: today }), // parked: not counted
    ], [], today);
    expect(v.plannedCount).toBe(1);
    expect(v.dayTotal).toBe(3);
    expect(v.dayDone).toBe(1);
  });

  it('a task that is planned and done is counted once', () => {
    const v = buildToday([task({ id: 'a', dueDate: today, startTime: '09:30', status: 'done', completedAt: at(10, 0) })], [], today);
    expect(v.dayTotal).toBe(1);
    expect(v.dayDone).toBe(1);
  });

  it('tracked time sets the length of the recorded block', () => {
    const v = buildToday([task({ id: 'a', status: 'done', completedAt: at(11, 0), workedSec: 40 * 60 })], [], today);
    expect(v.recorded[0]).toMatchObject({ startMin: 11 * 60 - 40, endMin: 11 * 60 });
  });

  it('the smallest version is amber and carries the reason', () => {
    const v = buildToday([task({ id: 'g', status: 'done', doneMinimum: true, completedAt: at(15, 10), startTime: '15:00', estimateMin: 30, dueDate: today })], [skip('g', 'Busy')], today);
    expect(v.recorded).toHaveLength(1); // not doubled with the skip
    expect(v.recorded[0]).toMatchObject({ tone: 'warn', sub: 'Smallest version · Busy' });
  });

  it('a missed task shows in its slot, and a skipped one keeps its planned slot with the reason', () => {
    const v = buildToday([
      task({ id: 'm', dueDate: today, startTime: '17:00', estimateMin: 45, missed: true }),
      task({ id: 's', dueDate: '2026-12-23', startTime: '16:00', estimateMin: 30 }), // skipped, moved to tomorrow
    ], [skip('s', 'Tired')], today);
    expect(v.planned.map((b) => b.taskId)).toEqual(['s', 'm']);
    expect(v.recorded.map((b) => [b.taskId, b.tone, b.sub])).toEqual([['s', 'bad', 'Skipped · Tired'], ['m', 'bad', 'Missed']]);
  });

  it('a task finished today with no plan is still recorded, and yesterday is not', () => {
    const v = buildToday([
      task({ id: 'a', status: 'done', completedAt: at(8, 30) }),
      task({ id: 'b', status: 'done', completedAt: new Date(2026, 11, 21, 9).toISOString() }),
    ], [], today);
    expect(v.recorded.map((b) => b.taskId)).toEqual(['a']);
    expect(v.planned).toHaveLength(0);
  });

  it('the window grows to fit early and late blocks and never shrinks below 08:00 to 18:00', () => {
    expect(buildToday([], [], today)).toMatchObject({ windowStart: 480, windowEnd: 1080 });
    const v = buildToday([task({ id: 'a', dueDate: today, startTime: '06:30', estimateMin: 30 }), task({ id: 'b', dueDate: today, startTime: '20:45', estimateMin: 60 })], [], today);
    expect(v).toMatchObject({ windowStart: 360, windowEnd: 22 * 60 });
  });
});

describe('overlap layout', () => {
  const b = (id: string, s: number, e: number) => ({ id, taskId: id, title: id, startMin: s, endMin: e, tone: 'plan' as const, sub: null });
  it('separate blocks use the full width', () => {
    expect(layoutBlocks([b('a', 60, 120), b('b', 120, 180)]).map((x) => [x.col, x.cols])).toEqual([[0, 1], [0, 1]]);
  });
  it('overlapping blocks sit side by side, and the next group starts fresh', () => {
    const out = layoutBlocks([b('a', 60, 180), b('b', 90, 150), b('c', 100, 130), b('d', 300, 360)]);
    const by = Object.fromEntries(out.map((x) => [x.id, [x.col, x.cols]]));
    expect(by).toEqual({ a: [0, 3], b: [1, 3], c: [2, 3], d: [0, 1] });
  });
});

describe('suggest a slot', () => {
  it('finds the next free 15-minute slot after a time, skipping planned blocks', () => {
    const planned = [{ startMin: 9 * 60, endMin: 10 * 60 }, { startMin: 10 * 60 + 30, endMin: 11 * 60 }];
    expect(suggestSlot(planned, 30, 9 * 60 + 5)).toBe(10 * 60); // gap 10:00 to 10:30 fits 30 min
    expect(suggestSlot(planned, 45, 9 * 60)).toBe(11 * 60); // 45 does not fit the gap
  });
  it('never starts before the day does, rounds up to the grid, and returns null when nothing fits', () => {
    expect(suggestSlot([], 30, 0)).toBe(8 * 60);
    expect(suggestSlot([], 30, 9 * 60 + 1)).toBe(9 * 60 + 15);
    expect(suggestSlot([{ startMin: 8 * 60, endMin: 21 * 60 }], 30, 0)).toBeNull();
    expect(suggestSlot([], 60, 20 * 60 + 15)).toBeNull();
  });
});

describe('tomorrow load', () => {
  it('flags a day planned beyond what fits', () => {
    const tmr = '2026-12-23';
    expect(tomorrowLoad([task({ id: 'a', dueDate: tmr, estimateMin: 300 }), task({ id: 'b', dueDate: tmr, estimateMin: 240 })], today))
      .toEqual({ plannedMin: 540, capacityMin: 480, over: true });
    expect(tomorrowLoad([task({ id: 'a', dueDate: tmr, estimateMin: 120 }), task({ id: 'b', dueDate: today, estimateMin: 999 })], today).over).toBe(false);
  });
});

describe('schema v3', () => {
  const driver = (db: DatabaseSync): SqlDriver => ({
    async exec(sql) { db.exec(sql); },
    async run(sql, params = []) { db.prepare(sql).run(...params); },
    async all<T>(sql: string, params: ReadonlyArray<string | number | null> = []) { return db.prepare(sql).all(...params) as T[]; },
  });
  it('upgrades a version 2 database in place and keeps its tasks', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec(SCHEMA_V1);
    db.exec(SCHEMA_V2);
    db.exec('pragma user_version = 2');
    db.prepare("insert into tasks (id, title, created_at, updated_at) values ('old', 'Old task', 'x', 'x')").run();
    const repo = createSqlRepo(driver(db));
    await repo.init();
    expect((await repo.listTasks())[0]).toMatchObject({ id: 'old', startTime: null });
    await repo.saveTask(task({ id: 'new', startTime: '10:30', estimateMin: 45 }));
    expect((await repo.listTasks()).find((t) => t.id === 'new')).toMatchObject({ startTime: '10:30', estimateMin: 45 });
    expect(db.prepare('pragma user_version').get()).toEqual({ user_version: 7 });
  });
});

describe('missed days of a repeating task', () => {
  it('leave the day view instead of piling up', () => {
    const habit = { repeat: 'daily' as const, seriesId: 's' };
    const view = buildToday([task({ id: 'old', ...habit, dueDate: '2026-12-20' }), task({ id: 'now', ...habit, dueDate: today })], [], today);
    expect(view.unscheduled.map((t) => t.id)).toEqual(['now']);
    expect(view.dayTotal).toBe(1);
  });
});

describe('tracked time on the day', () => {
  const day = '2026-12-21';
  const iso = (h: number, m = 0) => new Date(2026, 11, 21, h, m).toISOString();
  const session = { id: 's', taskId: 'a', title: 'Pitch', minutes: 25, startedAt: iso(9), interruptions: 1 };
  const entry = { id: 'e', taskId: 'b', title: 'Report', startedAt: iso(11), seconds: 3600 };

  it('draws focus sessions and work-timer time, noting interruptions', () => {
    const v = buildToday([], [], day, { focus: [session], work: [entry] });
    expect(v.recorded.map((b) => [b.title, b.startMin, b.endMin, b.sub])).toEqual([
      ['Pitch', 540, 565, 'Focus 25m · 1 interruption'],
      ['Report', 660, 720, 'Work 1h'],
    ]);
  });
  it('marks a finished task on its last stretch instead of drawing it twice', () => {
    const task = {
      id: 'a', title: 'Pitch', projectId: null, status: 'done' as const, big: false, essential: false, estimateMin: null, minimumVersion: null,
      dueDate: day, startTime: null, workedSec: 1500, missed: false, doneMinimum: false, parked: false,
      createdAt: iso(8), completedAt: iso(9, 30), updatedAt: iso(9, 30),
    };
    const v = buildToday([task], [], day, { focus: [session] });
    expect(v.recorded).toHaveLength(1);
    expect(v.recorded[0]!.sub).toBe('Done · Focus 25m · 1 interruption');
  });
  it('leaves other days out', () => expect(buildToday([], [], '2026-12-22', { focus: [session], work: [entry] }).recorded).toEqual([]));
});
