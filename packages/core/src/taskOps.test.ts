import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  SCHEMA_V1, addDays, applySkip, complete, createMemoryRepo, createSqlRepo, moveToTomorrow, park, reopen,
  splitTasks, topReason, unpark, type SkipRecord, type SqlDriver, type Task,
} from './index';

const task = (o: Partial<Task> & { id: string }): Task => ({
  title: o.id, projectId: null, status: 'pending', big: false, essential: false, estimateMin: null,
  minimumVersion: null, dueDate: null, workedSec: 0, missed: false, doneMinimum: false, startTime: null, parked: false,
  createdAt: '2026-12-20T08:00:00Z', completedAt: null, updatedAt: '2026-12-20T08:00:00Z', ...o,
});
const today = '2026-12-22';
const now = new Date(2026, 11, 22, 10, 0);

describe('task lists', () => {
  it('sorts into today, tomorrow, parked and done without dropping anything', () => {
    const tasks = [
      task({ id: 'a' }), // no date: today
      task({ id: 'b', dueDate: '2026-12-20' }), // overdue: today
      task({ id: 'c', dueDate: '2026-12-23' }), // tomorrow
      task({ id: 'd', parked: true }),
      task({ id: 'e', status: 'done', completedAt: now.toISOString() }),
      task({ id: 'f', status: 'done', completedAt: new Date(2026, 11, 20, 9).toISOString() }), // done earlier: leaves the list
    ];
    const l = splitTasks(tasks, today);
    expect(l.today.map((t) => t.id)).toEqual(['a', 'b']);
    expect(l.tomorrow.map((t) => t.id)).toEqual(['c']);
    expect(l.parked.map((t) => t.id)).toEqual(['d']);
    expect(l.done.map((t) => t.id)).toEqual(['e']);
  });
});

describe('task operations', () => {
  it('move to tomorrow clears missed and pauses a running task', () => {
    const t = moveToTomorrow(task({ id: 'a', missed: true, status: 'progress' }), today, now);
    expect(t).toMatchObject({ dueDate: '2026-12-23', missed: false, status: 'paused' });
  });
  it('park and unpark', () => {
    const p = park(task({ id: 'a', missed: true }), now);
    expect(p).toMatchObject({ parked: true, missed: false });
    expect(unpark(p, today, now)).toMatchObject({ parked: false, dueDate: today });
  });
  it('complete and reopen round trip', () => {
    const d = complete(task({ id: 'a', missed: true }), now);
    expect(d).toMatchObject({ status: 'done', missed: false, doneMinimum: false });
    expect(d.completedAt).not.toBeNull();
    expect(reopen(d, now)).toMatchObject({ status: 'pending', completedAt: null });
  });
  it('addDays crosses month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('skip flow', () => {
  const ctx = { today, now, recordId: 'r1' };
  it('the smallest version counts as done and records the reason', () => {
    const { task: t, record } = applySkip(task({ id: 'a', missed: true }), 'Tired', 'minimum', ctx);
    expect(t).toMatchObject({ status: 'done', doneMinimum: true, missed: false });
    expect(record).toEqual({ id: 'r1', taskId: 'a', reason: 'Tired', createdAt: now.toISOString() });
  });
  it('skipping moves the task to tomorrow and records the reason', () => {
    const { task: t, record } = applySkip(task({ id: 'a', missed: true }), 'Plans changed', 'tomorrow', ctx);
    expect(t).toMatchObject({ dueDate: '2026-12-23', status: 'pending', missed: false });
    expect(record.reason).toBe('Plans changed');
  });
  it('top reason reports the sample size and handles no data', () => {
    expect(topReason([])).toBeNull();
    const r = (reason: SkipRecord['reason'], i: number): SkipRecord => ({ id: String(i), taskId: null, reason, createdAt: '2026-12-22T00:00:00Z' });
    expect(topReason([r('Tired', 1), r('Busy', 2), r('Tired', 3)])).toEqual({ reason: 'Tired', count: 2, total: 3 });
  });
});

function nodeSqlite(): SqlDriver {
  const db = new DatabaseSync(':memory:');
  return {
    async exec(sql) { db.exec(sql); },
    async run(sql, params = []) { db.prepare(sql).run(...params); },
    async all<T>(sql: string, params: ReadonlyArray<string | number | null> = []) { return db.prepare(sql).all(...params) as T[]; },
  };
}

describe.each([['memory', () => createMemoryRepo()], ['sqlite', () => createSqlRepo(nodeSqlite())]] as const)('%s repo skips', (_n, make) => {
  it('stores skip records and the minimum-version flag', async () => {
    const repo = make();
    await repo.init();
    await repo.saveTask(complete(task({ id: 'a' }), now, true));
    await repo.addSkip({ id: 'r1', taskId: 'a', reason: 'Unwell', createdAt: '2026-12-22T09:00:00Z' });
    await repo.addSkip({ id: 'r1', taskId: 'a', reason: 'Unwell', createdAt: '2026-12-22T09:00:00Z' }); // same id twice: stored once
    expect((await repo.listTasks())[0]).toMatchObject({ doneMinimum: true });
    expect(await repo.listSkips()).toEqual([{ id: 'r1', taskId: 'a', reason: 'Unwell', createdAt: '2026-12-22T09:00:00Z' }]);
  });
});

describe('upgrading a phone that already has version 1 data', () => {
  it('keeps existing tasks and adds the new tables', async () => {
    const db = nodeSqlite();
    await db.exec(SCHEMA_V1);
    await db.exec('pragma user_version = 1');
    await db.run(
      `insert into tasks (id, title, status, big, essential, worked_sec, missed, parked, created_at, updated_at)
       values ('old', 'Old task', 'pending', 1, 0, 0, 1, 0, '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z')`,
    );
    const repo = createSqlRepo(db);
    await repo.init();
    expect(await repo.listTasks()).toMatchObject([{ id: 'old', title: 'Old task', big: true, missed: true, doneMinimum: false }]);
    await repo.addSkip({ id: 's', taskId: 'old', reason: 'Busy', createdAt: '2026-12-22T00:00:00Z' });
    expect(await repo.listSkips()).toHaveLength(1);
    await repo.init(); // running init again changes nothing
    expect(await repo.listTasks()).toHaveLength(1);
  });
});
