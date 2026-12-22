import { describe, expect, it } from 'vitest';
import {
  FRESH_START_DAYS, changeOptions, deltaLabel, finishWeekly, planFreshStart, quietDays, rangeLabel, shouldOfferFreshStart, toggleGoal,
  weekSummary, weeklyActive, weeklyDue, blockerTip, DEFAULT_NOTIFICATION_SETTINGS, planNotifications, flushDue,
  type DayRecord, type Expense, type FocusSession, type SkipRecord, type Task,
} from './index';

const task = (o: Partial<Task> & { id: string }): Task => ({
  title: o.id, projectId: null, status: 'pending', big: false, essential: false, estimateMin: null, minimumVersion: null, dueDate: '2026-12-27',
  startTime: null, workedSec: 0, missed: false, doneMinimum: false, parked: false,
  createdAt: '2026-12-14T08:00:00Z', completedAt: null, updatedAt: '2026-12-14T08:00:00Z', ...o,
});
const doneOn = (id: string, d: number, month = 12) => task({ id, status: 'done', completedAt: new Date(2026, month - 1, d, 12).toISOString() });
const skip = (id: string, reason: SkipRecord['reason'], d: number, taskId: string | null = null): SkipRecord => ({ id, taskId, reason, createdAt: new Date(2026, 11, d, 12).toISOString() });
const focus = (id: string, minutes: number, d: number): FocusSession => ({ id, taskId: null, title: 'x', minutes, startedAt: new Date(2026, 11, d, 10).toISOString() });
const expense = (id: string, day: string, amount: number): Expense => ({ id, title: id, category: 'Other', pay: 'UPI', amount, day, createdAt: `${day}T10:00:00` });
const rec = (day: string, energy: DayRecord['energy']): DayRecord => ({ day, win: '', energy, priorities: [], closedAt: `${day}T21:00:00` });
const base = { tasks: [] as Task[], skips: [] as SkipRecord[], focus: [] as FocusSession[], expenses: [] as Expense[], records: [] as DayRecord[], today: '2026-12-27' };

describe('weekSummary', () => {
  it('covers Monday to today and compares with the week before', () => {
    const s = weekSummary({
      ...base,
      tasks: [doneOn('a', 21), doneOn('b', 23), doneOn('c', 27), doneOn('old', 17), doneOn('older', 10), doneOn('next', 28)],
      focus: [focus('f1', 25, 22), focus('f2', 45, 26), focus('fo', 60, 16)],
      expenses: [expense('e1', '2026-12-21', 300), expense('e2', '2026-12-27', 120.5), expense('eo', '2026-12-20', 999)],
    });
    expect(s).toMatchObject({ start: '2026-12-21', end: '2026-12-27', days: 7, done: 3, focusMin: 70, spent: 420.5 });
    expect(s.prev).toMatchObject({ done: 1, focusMin: 60 });
  });
  it('counts only the days so far in a week that has just begun', () => {
    expect(weekSummary({ ...base, today: '2026-12-21' }).days).toBe(1);
    expect(weekSummary({ ...base, today: '2026-12-23' }).days).toBe(3);
  });
  it('finds the main blocker and a repeatedly skipped task', () => {
    const s = weekSummary({
      ...base,
      tasks: [task({ id: 'walk', title: 'Evening walk' })],
      skips: [skip('1', 'Tired', 21, 'walk'), skip('2', 'Tired', 22, 'walk'), skip('3', 'Busy', 23), skip('4', 'Tired', 24), skip('old', 'Forgot', 15)],
    });
    expect(s.skipped).toBe(4);
    expect(s.blocker).toEqual({ reason: 'Tired', count: 3 });
    expect(s.repeatSkip).toEqual({ title: 'Evening walk', count: 2 });
  });
  it('does not call a single skip a repeat, and has no blocker with no skips', () => {
    const one = weekSummary({ ...base, tasks: [task({ id: 'x' })], skips: [skip('1', 'Busy', 22, 'x')] });
    expect(one.repeatSkip).toBeNull();
    expect(weekSummary(base).blocker).toBeNull();
  });
  it('averages energy over closed days of this week only', () => {
    const s = weekSummary({ ...base, records: [rec('2026-12-21', 2), rec('2026-12-22', 3), rec('2026-12-23', null), rec('2026-12-19', 5)] });
    expect(s.closedDays).toBe(3);
    expect(s.avgEnergy).toBe(2.5);
    expect(weekSummary(base).avgEnergy).toBeNull();
  });
});

describe('labels', () => {
  it('writes ranges and deltas plainly', () => {
    expect(rangeLabel('2026-12-21', '2026-12-27')).toBe('21 to 27 December');
    expect(rangeLabel('2026-12-28', '2027-01-03')).toBe('28 Dec to 3 Jan');
    expect(rangeLabel('2026-12-21', '2026-12-21')).toBe('21 December');
    expect(deltaLabel(5, 3)).toBe('+2 vs last week');
    expect(deltaLabel(2, 5)).toBe('-3 vs last week');
    expect(deltaLabel(4, 4)).toBe('same as last week');
    expect(deltaLabel(0, 0)).toBeNull();
    expect(deltaLabel(70, 60, ' min')).toBe('+10 min vs last week');
  });
  it('has a tip for every skip reason', () => {
    for (const r of ['Tired', 'Busy', 'Forgot', 'Not in the mood', 'Unwell', 'Plans changed', 'Other'] as const) expect(blockerTip(r).length).toBeGreaterThan(10);
  });
});

describe('one change for next week', () => {
  it('suggests something for the main blocker and always allows keeping things as they are', () => {
    const tired = changeOptions({ blocker: { reason: 'Tired', count: 3 }, repeatSkip: null });
    expect(tired.map((o) => o.id)).toEqual(['morning', 'smallest', 'keep']);
    const busy = changeOptions({ blocker: { reason: 'Busy', count: 2 }, repeatSkip: null });
    expect(busy.map((o) => o.id)).toContain('max3');
    expect(changeOptions({ blocker: null, repeatSkip: null }).map((o) => o.id)).toEqual(['five', 'keep']);
  });
  it('puts the repeatedly skipped task first, and never offers more than 4', () => {
    const o = changeOptions({ blocker: { reason: 'Busy', count: 2 }, repeatSkip: { title: 'Evening walk', count: 3 } });
    expect(o[0]).toMatchObject({ id: 'shrink-repeat' });
    expect(o[0]!.label).toContain('Evening walk');
    expect(o.length).toBeLessThanOrEqual(4);
    expect(o.at(-1)!.id).toBe('keep');
  });
});

describe('goals and the saved record', () => {
  it('picks up to three, dropping the oldest on a fourth', () => {
    let g: string[] = [];
    for (const x of ['A', 'B', 'C']) g = toggleGoal(g, x);
    expect(g).toEqual(['A', 'B', 'C']);
    expect(toggleGoal(g, 'D')).toEqual(['B', 'C', 'D']);
    expect(toggleGoal(g, 'B')).toEqual(['A', 'C']);
  });
  it('is shown through the end of next week', () => {
    const r = finishWeekly({ start: '2026-12-21' }, { id: 'max3', label: 'x' }, ['Money', 'A', 'B', 'C'], new Date(2026, 11, 27, 19, 0));
    expect(r.goals).toEqual(['Money', 'A', 'B']);
    expect(r.activeUntil).toBe('2027-01-03');
    expect(weeklyActive(r, '2026-12-27')).toBe(true);
    expect(weeklyActive(r, '2027-01-03')).toBe(true);
    expect(weeklyActive(r, '2027-01-04')).toBe(false);
    expect(weeklyActive(r, '2026-12-26')).toBe(false);
    expect(weeklyActive(null, '2026-12-27')).toBe(false);
  });
});

describe('when Weekly Reset is due', () => {
  const sunday = (h: number) => new Date(2026, 11, 27, h, 0);
  it('is due on Sunday from 18:00 until done', () => {
    expect(weeklyDue(sunday(17), null)).toBe(false);
    expect(weeklyDue(sunday(18), null)).toBe(true);
    expect(weeklyDue(new Date(2026, 11, 26, 20, 0), null)).toBe(false);
    const done = finishWeekly({ start: '2026-12-21' }, null, [], sunday(18));
    expect(weeklyDue(sunday(20), done)).toBe(false);
    expect(weeklyDue(new Date(2027, 0, 3, 20, 0), done)).toBe(true);
  });
  const ctx = (o = {}) => ({ now: new Date(2026, 11, 26, 8, 0), settings: { ...DEFAULT_NOTIFICATION_SETTINGS, dailyReset: false }, badDay: false, leaveDays: [], focusUntil: null, dayClosed: false, ...o });
  it('plans a Sunday 18:00 reminder that lands in the inbox with a weekly target', () => {
    const plan = planNotifications([], ctx());
    expect(plan.map((p) => `${p.kind}@${p.at}`)).toEqual([`weekly@${new Date(2026, 11, 27, 18, 0).toISOString()}`]);
    const r = flushDue([], plan, new Date(2026, 11, 27, 18, 5));
    expect(r.inbox[0]).toMatchObject({ kind: 'weekly', go: 'weekly', unread: true });
  });
  it('is not planned once the week is done, when switched off, or on a leave day', () => {
    expect(planNotifications([], ctx({ weekClosed: true }))).toEqual([]);
    expect(planNotifications([], ctx({ settings: { ...DEFAULT_NOTIFICATION_SETTINGS, dailyReset: false, weeklyReset: false } }))).toEqual([]);
    expect(planNotifications([], ctx({ leaveDays: ['2026-12-27'] }))).toEqual([]);
  });
});

describe('Fresh Start', () => {
  it('is offered after three quiet days', () => {
    expect(FRESH_START_DAYS).toBe(3);
    expect(quietDays('2026-12-18', '2026-12-22')).toBe(4);
    expect(quietDays(null, '2026-12-22')).toBe(0);
    expect(quietDays('2026-12-23', '2026-12-22')).toBe(0);
    expect(shouldOfferFreshStart(2)).toBe(false);
    expect(shouldOfferFreshStart(3)).toBe(true);
  });
  it('parks open tasks, clears missed marks and time slots, and leaves done tasks alone', () => {
    const now = new Date(2026, 11, 22, 9, 0);
    const tasks = [
      task({ id: 'open' }), task({ id: 'late', missed: true, startTime: '09:00', estimateMin: 30 }), doneOn('done', 20),
      task({ id: 'parked-clean', parked: true }), task({ id: 'parked-missed', parked: true, missed: true }),
    ];
    const { save, parked } = planFreshStart(tasks, now);
    expect(parked).toBe(2);
    const by = Object.fromEntries(save.map((t) => [t.id, t]));
    expect(by.open).toMatchObject({ parked: true, missed: false });
    expect(by.late).toMatchObject({ parked: true, missed: false, startTime: null });
    expect(by['parked-missed']).toMatchObject({ parked: true, missed: false });
    expect(by.done).toBeUndefined();
    expect(by['parked-clean']).toBeUndefined();
    expect(by.open!.updatedAt).toBe(now.toISOString());
  });
});
