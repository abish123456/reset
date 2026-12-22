import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTIFICATION_SETTINGS as DEF,
  IDLE_CLOCK,
  bigThree,
  completeTask,
  formatTracked,
  isQuiet,
  parseExpense,
  parseQuickAdd,
  pauseTask,
  pickWhatNow,
  planLadder,
  shouldNotify,
  startTask,
  streak,
  summarizeAttendance,
  type Task,
} from './index';

const task = (o: Partial<Task> & { id: string }): Task => ({
  title: o.id, projectId: null, status: 'pending', big: false, essential: false, estimateMin: null,
  minimumVersion: null, dueDate: null, workedSec: 0, missed: false, doneMinimum: false, parked: false,
  createdAt: '2026-12-20T00:00:00Z', completedAt: null, updatedAt: '2026-12-20T00:00:00Z', ...o,
});

describe('quick add', () => {
  it('parses "chai 20" as a cash food expense', () => {
    expect(parseExpense('chai 20')).toEqual({ title: 'Chai', amount: 20, pay: 'Cash', category: 'Food and drink' });
  });
  it('reads the payment method', () => {
    expect(parseExpense('auto 150 upi')).toMatchObject({ amount: 150, pay: 'UPI', category: 'Transport' });
  });
  it('does not treat a plain sentence as an expense', () => {
    expect(parseExpense('call the bank')).toBeNull();
    expect(parseQuickAdd('call the bank').kind).toBe('task');
  });
  it('recognises water and respects a forced kind', () => {
    expect(parseQuickAdd('drank a glass').kind).toBe('water');
    expect(parseQuickAdd('chai 20', 'task').kind).toBe('task');
  });
});

describe('reminder ladder', () => {
  it('full ladder is 0, +10, +30 then a silent missed mark', () => {
    const steps = planLadder({ escalation: true, maxPerActivity: 3 });
    expect(steps.map((s) => [s.step, s.offsetMin, s.notify])).toEqual([
      ['reminder', 0, true], ['follow-up', 10, true], ['last-nudge', 30, true], ['missed', 60, false],
    ]);
  });
  it('never sends more than the maximum', () => {
    expect(planLadder({ escalation: true, maxPerActivity: 1 }).filter((s) => s.notify)).toHaveLength(1);
    expect(planLadder({ escalation: false, maxPerActivity: 3 }).filter((s) => s.notify)).toHaveLength(1);
  });
  it('handles quiet hours that cross midnight', () => {
    expect(isQuiet(new Date(2026, 11, 21, 23, 0), DEF)).toBe(true);
    expect(isQuiet(new Date(2026, 11, 21, 6, 59), DEF)).toBe(true);
    expect(isQuiet(new Date(2026, 11, 21, 7, 0), DEF)).toBe(false);
    expect(isQuiet(new Date(2026, 11, 21, 12, 0), DEF)).toBe(false);
  });
  it('holds notifications during focus, leave and quiet hours', () => {
    const noon = new Date(2026, 11, 21, 12, 0);
    expect(shouldNotify(DEF, { at: noon, inFocusSession: false, onLeaveDay: false })).toBe(true);
    expect(shouldNotify(DEF, { at: noon, inFocusSession: true, onLeaveDay: false })).toBe(false);
    expect(shouldNotify(DEF, { at: noon, inFocusSession: false, onLeaveDay: true })).toBe(false);
    expect(shouldNotify({ ...DEF, enabled: false }, { at: noon, inFocusSession: false, onLeaveDay: false })).toBe(false);
  });
});

describe('what now', () => {
  const today = '2026-12-21';
  it('prefers an overdue essential task', () => {
    const picked = pickWhatNow(
      [task({ id: 'a' }), task({ id: 'b', essential: true, dueDate: '2026-12-19' }), task({ id: 'c', dueDate: today })],
      { badDay: false, today },
    );
    expect(picked?.id).toBe('b');
  });
  it('resumes a running task before anything else', () => {
    const picked = pickWhatNow([task({ id: 'a', essential: true, dueDate: '2026-12-01' }), task({ id: 'b', status: 'progress' })], { badDay: false, today });
    expect(picked?.id).toBe('b');
  });
  it('shows essentials only on a bad day, and nothing when there are none', () => {
    const tasks = [task({ id: 'a' }), task({ id: 'b', essential: true })];
    expect(pickWhatNow(tasks, { badDay: true, today })?.id).toBe('b');
    expect(pickWhatNow([task({ id: 'a' })], { badDay: true, today })).toBeNull();
  });
  it('does not suggest a task planned for a later day', () => {
    const tasks = [task({ id: 'a', dueDate: '2026-12-22', essential: true }), task({ id: 'b' })];
    expect(pickWhatNow(tasks, { badDay: false, today })?.id).toBe('b');
    expect(pickWhatNow([tasks[0]!], { badDay: false, today })).toBeNull();
  });
  it('big three respects bad day mode and the cap', () => {
    const tasks = ['a', 'b', 'c', 'd'].map((id) => task({ id, big: true, essential: id === 'a' }));
    expect(bigThree(tasks, { badDay: false, today })).toHaveLength(3);
    expect(bigThree(tasks, { badDay: true, today }).map((t) => t.id)).toEqual(['a']);
  });
});

describe('work clock', () => {
  const t0 = new Date('2026-12-21T10:00:00Z');
  const t1 = new Date('2026-12-21T10:10:00Z');
  it('saves elapsed time on pause and keeps one clock only', () => {
    let tasks = [task({ id: 'a' }), task({ id: 'b' })];
    let clock = IDLE_CLOCK;
    ({ tasks, clock } = startTask(tasks, clock, 'a', t0));
    ({ tasks, clock } = startTask(tasks, clock, 'b', t1)); // switching pauses a
    expect(tasks.find((t) => t.id === 'a')).toMatchObject({ status: 'paused', workedSec: 600 });
    expect(clock.activeTaskId).toBe('b');
    ({ tasks, clock } = pauseTask(tasks, clock, new Date('2026-12-21T10:15:00Z')));
    expect(tasks.find((t) => t.id === 'b')?.workedSec).toBe(300);
    expect(clock).toEqual(IDLE_CLOCK);
  });
  it('completing a running task banks its time', () => {
    const started = startTask([task({ id: 'a' })], IDLE_CLOCK, 'a', t0);
    const done = completeTask(started.tasks, started.clock, 'a', t1);
    expect(done.tasks[0]).toMatchObject({ status: 'done', workedSec: 600 });
    expect(done.clock).toEqual(IDLE_CLOCK);
  });
  it('formats tracked time', () => {
    expect(formatTracked(0)).toBe('0m');
    expect(formatTracked(245)).toBe('4m 05s');
    expect(formatTracked(4200)).toBe('1h 10m');
  });
});

describe('attendance and streaks', () => {
  it('summarises the month', () => {
    expect(summarizeAttendance({ '2026-12-01': 'office', '2026-12-02': 'wfh', '2026-12-03': 'leave', '2026-12-04': 'half-day' }))
      .toEqual({ office: 1, wfh: 1, leave: 1, halfDay: 1 });
  });
  it('leave days neither extend nor break a streak', () => {
    const done = new Set(['2026-12-21', '2026-12-19', '2026-12-18']);
    expect(streak(done, { '2026-12-20': 'leave' }, '2026-12-21')).toBe(3);
    expect(streak(done, {}, '2026-12-21')).toBe(1); // a missed day breaks it
  });
});
