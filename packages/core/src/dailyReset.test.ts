import { describe, expect, it } from 'vitest';
import { bigThree, planCloseDay, scorecard, suggestPriorities, type SkipRecord, type Task } from './index';

const task = (o: Partial<Task> & { id: string }): Task => ({
  title: o.id, projectId: null, status: 'pending', big: false, essential: false, estimateMin: null,
  minimumVersion: null, dueDate: null, workedSec: 0, missed: false, doneMinimum: false, startTime: null, parked: false,
  createdAt: '2026-12-20T08:00:00Z', completedAt: null, updatedAt: '2026-12-20T08:00:00Z', ...o,
});
const today = '2026-12-22';
const now = new Date(2026, 11, 22, 21, 0);
let n = 0;
const ctx = { today, now, newId: () => `new${++n}` };
const input = (o: Partial<Parameters<typeof planCloseDay>[1]> = {}) => ({ choices: {}, win: '', energy: null, priorities: [], ...o });
const skip = (id: string, at: Date): SkipRecord => ({ id, taskId: null, reason: 'Tired', createdAt: at.toISOString() });

describe('scorecard', () => {
  it('counts done (including smallest version), skipped today, missed and open', () => {
    const tasks = [
      task({ id: 'a', status: 'done', completedAt: now.toISOString() }),
      task({ id: 'b', status: 'done', doneMinimum: true, completedAt: now.toISOString() }),
      task({ id: 'c', status: 'done', completedAt: new Date(2026, 11, 20, 9).toISOString() }), // yesterday: not counted
      task({ id: 'd', missed: true }),
      task({ id: 'e' }),
      task({ id: 'f', dueDate: '2026-12-23' }), // tomorrow: not open today
    ];
    const skips = [skip('s1', now), skip('s2', new Date(2026, 11, 21, 10))];
    expect(scorecard(tasks, skips, today)).toEqual({ done: 2, skipped: 1, missed: 1, open: 2 });
  });
});

describe('close the day', () => {
  it('sends each leftover where the user chose, and defaults to tomorrow', () => {
    const tasks = [
      task({ id: 'a' }), task({ id: 'b' }), task({ id: 'c' }), task({ id: 'd' }),
      task({ id: 'x', status: 'done', completedAt: now.toISOString() }),
    ];
    const plan = planCloseDay(tasks, input({ choices: { b: 'later', c: 'park', d: 'drop' } }), ctx);
    const by = Object.fromEntries(plan.save.map((t) => [t.id, t]));
    expect(by.a).toMatchObject({ dueDate: '2026-12-23', parked: false });
    expect(by.b).toMatchObject({ dueDate: '2026-12-25', parked: false });
    expect(by.c).toMatchObject({ parked: true });
    expect(plan.drop).toEqual(['d']);
    expect(by.d).toBeUndefined();
    expect(by.x).toBeUndefined(); // finished work is left alone
  });

  it('clears missed and the old Big 3 flag on leftovers', () => {
    const plan = planCloseDay([task({ id: 'a', big: true, missed: true })], input(), ctx);
    expect(plan.save[0]).toMatchObject({ big: false, missed: false, dueDate: '2026-12-23' });
  });

  it('makes tomorrow Big 3 from existing tasks and new titles, capped at three without repeats', () => {
    const tasks = [task({ id: 'a', title: 'Pitch draft' }), task({ id: 'p', title: 'Dentist', parked: true })];
    const plan = planCloseDay(tasks, input({ priorities: ['  pitch draft ', 'Dentist', 'Call mum', 'Pitch Draft', 'Fourth one'] }), ctx);
    const big = plan.save.filter((t) => t.big);
    expect(big.map((t) => t.title).sort()).toEqual(['Call mum', 'Dentist', 'Pitch draft']);
    expect(big.every((t) => t.dueDate === '2026-12-23' && !t.parked)).toBe(true);
    expect(plan.save.find((t) => t.title === 'Call mum')).toMatchObject({ status: 'pending', dueDate: '2026-12-23' });
    expect(plan.record.priorities).toEqual(['pitch draft', 'Dentist', 'Call mum']);
    expect(plan.save).toHaveLength(3); // existing tasks reused, one new
  });

  it('a task the user drops is not reused as a priority', () => {
    const plan = planCloseDay([task({ id: 'a', title: 'Old idea' })], input({ choices: { a: 'drop' }, priorities: ['Old idea'] }), ctx);
    expect(plan.drop).toEqual(['a']);
    const big = plan.save.filter((t) => t.big);
    expect(big).toHaveLength(1);
    expect(big[0]!.id).not.toBe('a'); // a fresh task, not the dropped one
  });

  it('drops the flag from tasks already flagged for tomorrow that were not re-picked', () => {
    const tasks = [task({ id: 'a', big: true, dueDate: '2026-12-23' }), task({ id: 'b', big: true, dueDate: '2026-12-23' })];
    const plan = planCloseDay(tasks, input({ priorities: ['b'] }), ctx);
    const by = Object.fromEntries(plan.save.map((t) => [t.id, t]));
    expect(by.a?.big).toBe(false);
    expect(by.b?.big).toBe(true);
  });

  it('records the win, energy and the day', () => {
    const plan = planCloseDay([], input({ win: ' Sent the invoice ', energy: 4 }), ctx);
    expect(plan.record).toMatchObject({ day: today, win: 'Sent the invoice', energy: 4 });
  });

  it('after closing, today\'s Big 3 no longer shows tomorrow\'s picks, and yesterday\'s done ones are gone', () => {
    const tasks = [task({ id: 'a', title: 'Pitch', big: true })];
    const plan = planCloseDay(tasks, input({ priorities: ['Pitch'] }), ctx);
    expect(bigThree(plan.save, { badDay: false, today })).toHaveLength(0);
    expect(bigThree(plan.save, { badDay: false, today: '2026-12-23' }).map((t) => t.title)).toEqual(['Pitch']);
    const old = task({ id: 'o', big: true, status: 'done', completedAt: new Date(2026, 11, 21, 9).toISOString() });
    expect(bigThree([old], { badDay: false, today })).toHaveLength(0);
  });
});

describe('suggested priorities', () => {
  it('prefers big and essential tasks that are going to tomorrow, and skips parked or dropped ones', () => {
    const tasks = [
      task({ id: 'a', title: 'A' }), task({ id: 'b', title: 'B', big: true }), task({ id: 'c', title: 'C', essential: true }),
      task({ id: 'd', title: 'D' }), task({ id: 'e', title: 'E', big: true }), task({ id: 'f', title: 'F', dueDate: '2026-12-23' }),
    ];
    expect(suggestPriorities(tasks, { e: 'park' }, today)).toEqual(['B', 'C', 'A']);
    expect(suggestPriorities(tasks, { a: 'drop', d: 'later' }, today)).toEqual(['B', 'E', 'C']);
  });
});

describe('moving a task to a chosen day', () => {
  it('uses the picked day, and ignores one that has passed', () => {
    const tasks = [task({ id: 'a' }), task({ id: 'b' })];
    const plan = planCloseDay(tasks, input({ choices: { a: 'later', b: 'later' }, dates: { a: '2027-01-15', b: today } }), ctx);
    expect(plan.save.find((t) => t.id === 'a')!.dueDate).toBe('2027-01-15');
    expect(plan.save.find((t) => t.id === 'b')!.dueDate! > today).toBe(true);
  });
});
