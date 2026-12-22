import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { createMemoryRepo, createSqlRepo, SCHEMA_V1, SCHEMA_V2, SCHEMA_V3, SCHEMA_V4, type SqlDriver } from './repo';
import {
  addToGoal, budgetCheck, buyPause, byCategory, expensesOn, hms, hasGoal, inr, keptThisMonth, limitState, mergeMoneySettings, newExpense,
  pauseEnded, pauseLeftSec, pauseProgress, savePause, setPauseTag, skipPause, spentOn, spentThisWeek, startPause, waitingPauses, weekStart,
} from './money';
import { DEFAULT_MONEY_SETTINGS, type Expense } from './types';

const at = (iso: string) => new Date(iso);
const exp = (id: string, day: string, amount: number, category: Expense['category'] = 'Other', time = '10:00:00'): Expense => ({
  id, title: id, amount, category, pay: 'UPI', day, createdAt: `${day}T${time}`,
});

describe('inr', () => {
  it('groups digits the Indian way', () => {
    expect(inr(0)).toBe('₹0');
    expect(inr(240)).toBe('₹240');
    expect(inr(4999)).toBe('₹4,999');
    expect(inr(100000)).toBe('₹1,00,000');
    expect(inr(1234567)).toBe('₹12,34,567');
    expect(inr(-1500)).toBe('-₹1,500');
  });
});

describe('weeks and totals', () => {
  it('starts the week on Monday', () => {
    expect(weekStart('2026-12-21')).toBe('2026-12-21'); // Monday
    expect(weekStart('2026-12-22')).toBe('2026-12-21');
    expect(weekStart('2026-12-27')).toBe('2026-12-21'); // Sunday
    expect(weekStart('2026-12-28')).toBe('2026-12-28');
  });
  const list = [exp('a', '2026-12-20', 500), exp('b', '2026-12-21', 240), exp('c', '2026-12-22', 150), exp('d', '2026-12-22', 250.5), exp('e', '2026-12-28', 99)];
  it('adds up one day and the current week', () => {
    expect(spentOn(list, '2026-12-22')).toBe(400.5);
    expect(spentThisWeek(list, '2026-12-22')).toBe(640.5);
    expect(spentThisWeek(list, '2026-12-27')).toBe(640.5);
    expect(spentThisWeek(list, '2026-12-28')).toBe(99);
  });
  it('lists a day newest first and groups by category', () => {
    const l = [exp('x', '2026-12-22', 10, 'Food and drink', '08:00:00'), exp('y', '2026-12-22', 30, 'Transport', '09:00:00'), exp('z', '2026-12-22', 25, 'Food and drink', '10:00:00')];
    expect(expensesOn(l, '2026-12-22').map((e) => e.id)).toEqual(['z', 'y', 'x']);
    expect(byCategory(l, '2026-12-22')).toEqual([{ category: 'Food and drink', total: 35 }, { category: 'Transport', total: 30 }]);
  });
  it('creates an expense for the local day', () => {
    const e = newExpense({ title: ' Chai ', amount: 20.004, category: 'Food and drink', pay: 'Cash' }, new Date(2026, 11, 22, 9, 30), 'id1');
    expect(e).toMatchObject({ title: 'Chai', amount: 20, day: '2026-12-22', id: 'id1' });
  });
});

describe('limits', () => {
  it('turns warm from 85% and never goes past a full bar', () => {
    expect(limitState(500, 1000)).toMatchObject({ pct: 50, rawPct: 50, tone: 'ok' });
    expect(limitState(850, 1000).tone).toBe('ok');
    expect(limitState(851, 1000).tone).toBe('warn');
    expect(limitState(1500, 1000)).toMatchObject({ pct: 100, rawPct: 150, tone: 'warn' });
    expect(limitState(10, 0)).toMatchObject({ pct: 0, tone: 'ok' });
  });
  it('merges saved settings over the defaults', () => {
    expect(mergeMoneySettings(null)).toEqual(DEFAULT_MONEY_SETTINGS);
    expect(mergeMoneySettings({ dailyLimit: 500 })).toEqual({ ...DEFAULT_MONEY_SETTINGS, dailyLimit: 500 });
  });
});

describe('Purchase Pause', () => {
  const start = at('2026-12-22T09:15:00.000Z');
  const p = startPause({ title: ' Headphones ', amount: 4999, tag: 'Want' }, start, 'p1');
  it('waits 24 hours', () => {
    expect(p).toMatchObject({ title: 'Headphones', status: 'waiting', decidedAt: null });
    expect(pauseLeftSec(p, start)).toBe(86400);
    expect(pauseLeftSec(p, at('2026-12-23T08:15:00.000Z'))).toBe(3600);
    expect(pauseEnded(p, at('2026-12-23T09:14:59.000Z'))).toBe(false);
    expect(pauseEnded(p, at('2026-12-23T09:15:00.000Z'))).toBe(true);
    expect(pauseLeftSec(p, at('2027-01-01T00:00:00.000Z'))).toBe(0);
    expect(pauseProgress(p, at('2026-12-22T21:15:00.000Z'))).toBeCloseTo(0.5);
  });
  it('formats the countdown', () => {
    expect(hms(86400)).toBe('24:00:00');
    expect(hms(21 * 3600 + 14 * 60 + 8)).toBe('21:14:08');
    expect(hms(-5)).toBe('00:00:00');
  });
  it('can change its tag only while waiting', () => {
    expect(setPauseTag(p, 'Impulse').tag).toBe('Impulse');
    expect(setPauseTag(skipPause(p, start), 'Need').tag).toBe('Want');
  });
  it('can be skipped or saved at any time, and counts toward the month', () => {
    const skipped = skipPause(p, at('2026-12-22T10:00:00.000Z'));
    expect(skipped.status).toBe('skipped');
    const saved = savePause(startPause({ title: 'Shoes', amount: 1000, tag: 'Want' }, start, 'p2'), at('2026-12-23T10:00:00.000Z'));
    const lastMonth = skipPause(startPause({ title: 'Old', amount: 700, tag: 'Want' }, at('2026-11-02T09:00:00.000Z'), 'p3'), at('2026-11-02T09:30:00.000Z'));
    expect(keptThisMonth([skipped, saved, lastMonth, p], '2026-12-23')).toBe(5999);
    expect(skipPause(skipped, at('2026-12-30T00:00:00.000Z')).decidedAt).toBe(skipped.decidedAt);
  });
  it('turns into an expense only after the cooling-off', () => {
    expect(buyPause(p, at('2026-12-22T20:00:00.000Z'), 'e1')).toBeNull();
    const r = buyPause(p, at('2026-12-23T09:16:00.000Z'), 'e1')!;
    expect(r.pause.status).toBe('bought');
    expect(r.expense).toMatchObject({ id: 'e1', title: 'Headphones', amount: 4999, category: 'Shopping' });
    expect(buyPause(r.pause, at('2026-12-24T00:00:00.000Z'), 'e2')).toBeNull();
  });
  it('lists waiting pauses by the soonest end', () => {
    const later = startPause({ title: 'B', amount: 1, tag: 'Need' }, at('2026-12-22T12:00:00.000Z'), 'b');
    expect(waitingPauses([later, p, skipPause(p, start)]).map((x) => x.id)).toEqual(['p1', 'b']);
  });
  it('checks the weekly budget with and without the purchase', () => {
    const list = [exp('a', '2026-12-22', 3200)];
    const c = budgetCheck(list, '2026-12-22', 6000, 4999);
    expect(c.spentNow).toBe(3200);
    expect(c.spentAfter).toBe(8199);
    expect(c.now.tone).toBe('ok');
    expect(c.after).toMatchObject({ pct: 100, tone: 'warn' });
  });
});

describe('savings goal', () => {
  it('needs a name and target before money can move there', () => {
    expect(hasGoal(DEFAULT_MONEY_SETTINGS)).toBe(false);
    expect(addToGoal(DEFAULT_MONEY_SETTINGS, 500)).toEqual(DEFAULT_MONEY_SETTINGS);
    const g = { ...DEFAULT_MONEY_SETTINGS, goalName: 'Weekend trip', goalTarget: 10000, goalSaved: 3450 };
    expect(hasGoal(g)).toBe(true);
    expect(addToGoal(g, 4999).goalSaved).toBe(8449);
  });
});

const sqliteDriver = (db: DatabaseSync): SqlDriver => ({
  async exec(sql) { db.exec(sql); },
  async run(sql, params = []) { db.prepare(sql).run(...params); },
  async all<T>(sql: string, params: ReadonlyArray<string | number | null> = []) { return db.prepare(sql).all(...params) as T[]; },
});

describe.each([
  ['memory', () => createMemoryRepo()],
  ['sql', () => createSqlRepo(sqliteDriver(new DatabaseSync(':memory:')))],
])('%s repo money', (_name, make) => {
  it('saves, lists and removes expenses', async () => {
    const repo = make();
    await repo.init();
    const a = exp('a', '2026-12-22', 240, 'Food and drink');
    await repo.saveExpense(a);
    await repo.saveExpense({ ...a, amount: 260 });
    await repo.saveExpense(exp('b', '2026-12-22', 150, 'Transport'));
    expect((await repo.listExpenses()).map((e) => [e.id, e.amount])).toEqual([['a', 260], ['b', 150]]);
    await repo.deleteExpense('a', new Date());
    expect((await repo.listExpenses()).map((e) => e.id)).toEqual(['b']);
  });
  it('keeps pauses through their decisions', async () => {
    const repo = make();
    await repo.init();
    const p = startPause({ title: 'Headphones', amount: 4999.5, tag: 'Want' }, at('2026-12-22T09:15:00.000Z'), 'p1');
    await repo.savePause(p);
    await repo.savePause(setPauseTag(p, 'Impulse'));
    expect(await repo.listPauses()).toEqual([{ ...p, tag: 'Impulse' }]);
    const done = skipPause(p, at('2026-12-22T11:00:00.000Z'));
    await repo.savePause(done);
    expect((await repo.listPauses())[0]).toMatchObject({ status: 'skipped', decidedAt: '2026-12-22T11:00:00.000Z' });
  });
});

describe('sql upgrade to v5', () => {
  it('keeps tasks and adds the money tables', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec(SCHEMA_V1); db.exec(SCHEMA_V2); db.exec(SCHEMA_V3); db.exec(SCHEMA_V4); db.exec('pragma user_version = 4');
    db.prepare("insert into tasks (id, title, created_at, updated_at) values ('t1', 'Old task', 'x', 'x')").run();
    const repo = createSqlRepo(sqliteDriver(db));
    await repo.init();
    expect((db.prepare('pragma user_version').get() as { user_version: number }).user_version).toBe(5);
    expect((await repo.listTasks()).map((t) => t.title)).toEqual(['Old task']);
    await repo.saveExpense(exp('a', '2026-12-22', 20));
    expect(await repo.listExpenses()).toHaveLength(1);
  });
});
