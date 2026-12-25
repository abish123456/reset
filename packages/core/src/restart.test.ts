import { describe, expect, it } from 'vitest';
import { currentStreak, dueOccurrences, easePct, eased, easeWater, planFreshStart, waterTarget, mergeWaterSettings, type Task } from './index';

const task = (id: string, patch: Partial<Task> = {}): Task => ({
  id, title: id, projectId: null, status: 'pending', big: false, essential: false, estimateMin: null, minimumVersion: null,
  dueDate: null, startTime: null, workedSec: 0, missed: false, doneMinimum: false, parked: false,
  createdAt: '2026-12-01T09:00:00.000Z', completedAt: null, updatedAt: '2026-12-01T09:00:00.000Z', ...patch,
});
const done = (id: string, day: number, patch: Partial<Task> = {}) =>
  task(id, { status: 'done', completedAt: new Date(2026, 11, day, 12).toISOString(), ...patch });
const rest = { leaveDays: [] as string[], badDays: [] as string[] };

describe('streak', () => {
  const tasks = [done('a', 22), done('b', 23), done('c', 25)];
  it('counts days in a row with something finished', () => {
    expect(currentStreak(tasks, rest, '2026-12-23')).toBe(2);
    expect(currentStreak(tasks, rest, '2026-12-25')).toBe(1);
  });
  it('is not broken by today still going, a leave day or a bad day', () => {
    expect(currentStreak(tasks, rest, '2026-12-24')).toBe(2);
    expect(currentStreak(tasks, { leaveDays: ['2026-12-24'], badDays: [] }, '2026-12-25')).toBe(3);
    expect(currentStreak(tasks, { leaveDays: [], badDays: ['2026-12-24'] }, '2026-12-25')).toBe(3);
  });
  it('begins again after a Fresh Start', () => expect(currentStreak(tasks, rest, '2026-12-23', '2026-12-23')).toBe(1));
  it('is nothing before anything is done', () => expect(currentStreak([task('a')], rest, '2026-12-23')).toBe(0));
});

describe('building back up', () => {
  const plan = { day: '2026-12-01', habits: [] };
  it('is half the first week, three quarters the second, then full', () => {
    expect(['2026-12-01', '2026-12-07', '2026-12-08', '2026-12-14', '2026-12-15'].map((d) => easePct(plan, d))).toEqual([50, 50, 75, 75, 100]);
    expect(easePct(null, '2026-12-01')).toBe(100);
  });
  it('rounds to a friendly step', () => {
    expect(eased(6000, 50, 100)).toBe(3000);
    expect(eased(180, 75, 5)).toBe(135);
    expect(eased(2500, 100, 50)).toBe(2500);
  });
  it('lowers the water target and says why', () => {
    const full = waterTarget(mergeWaterSettings(null), '2026-12-01');
    const half = easeWater(full, 50);
    expect(half.ml).toBeLessThan(full.ml);
    expect(half.lines.reduce((n, l) => n + l.ml, 0)).toBe(half.ml);
  });
});

describe('habits picked at a Fresh Start', () => {
  const now = new Date(2026, 11, 25, 9);
  const habit = (series: string, patch: Partial<Task> = {}) => task(`${series}-1`, { repeat: 'daily', seriesId: series, dueDate: '2026-12-25', ...patch });

  it('keeps the picked ones going and pauses the rest', () => {
    const { save } = planFreshStart([habit('walk'), habit('read')], now, ['walk']);
    expect(save.map((t) => [t.seriesId, t.parked])).toEqual([['read', true]]);
  });
  it('pauses nothing when none were picked', () => expect(planFreshStart([habit('walk')], now).save).toEqual([]));
  it('pauses a habit whose last record was finished', () => {
    const last = habit('read', { status: 'done', completedAt: new Date(2026, 11, 21, 9).toISOString(), dueDate: '2026-12-21' });
    const { save } = planFreshStart([last, habit('walk')], now, ['walk']);
    expect(save).toMatchObject([{ id: 'read:2026-12-25', status: 'pending', parked: true, completedAt: null }]);
    expect(dueOccurrences([last, ...save], '2026-12-26')).toEqual([]);
  });
});
