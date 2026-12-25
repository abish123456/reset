import { describe, expect, it } from 'vitest';
import { isSyncedSetting } from './sync';
import { daySteps, distanceLabel, distanceM, mergeWalkSettings, stepGoal, stepsKey, stride, suggestedGoal, walkKey, walkSteps, walkedMin, walksOn, stepTicks, type Walk } from './walking';
import type { Task } from './types';

const DAY = '2026-12-22';
const walk = (minutes: number, steps: number | null = null): Walk => ({ id: 'a', at: `${DAY}T07:00:00.000Z`, minutes, steps });

describe('walking', () => {
  it('works out the stride from your own measure, then height, then a usual figure', () => {
    expect(stride(mergeWalkSettings({ strideCm: 66 }), 170)).toEqual({ cm: 66, from: 'own' });
    expect(stride(mergeWalkSettings(null), 170)).toEqual({ cm: 70, from: 'height' });
    expect(stride(mergeWalkSettings(null), 180)).toEqual({ cm: 75, from: 'height' });
    expect(stride(mergeWalkSettings(null), null)).toEqual({ cm: 70, from: 'usual' });
  });

  it('turns steps into distance', () => {
    expect(distanceM(1000, 70)).toBe(700);
    expect(distanceLabel(700)).toBe('700 m');
    expect(distanceLabel(2440)).toBe('2.4 km');
  });

  it('reads the walks of one day and leaves out removed ones', () => {
    const settings = {
      [walkKey(DAY, 'b')]: { at: `${DAY}T18:00:00.000Z`, minutes: 20, steps: 2100 },
      [walkKey(DAY, 'a')]: { at: `${DAY}T07:00:00.000Z`, minutes: 10, steps: null },
      [walkKey(DAY, 'c')]: { at: `${DAY}T09:00:00.000Z`, minutes: 0, steps: null },
      [walkKey('2026-12-21', 'd')]: { at: '2026-12-21T07:00:00.000Z', minutes: 30, steps: null },
      'walk.active': { at: `${DAY}T10:00:00.000Z` },
    };
    const walks = walksOn(settings, DAY);
    expect(walks.map((w) => w.id)).toEqual(['a', 'b']);
    expect(walkedMin(walks)).toBe(30);
    expect(walkSteps(walks)).toBe(1000 + 2100);
  });

  it('never counts a walk twice', () => {
    expect(daySteps(5000, [walk(20, 2000)])).toEqual({ steps: 5000, from: 'phone' });
    expect(daySteps(300, [walk(20, 2000)])).toEqual({ steps: 2000, from: 'walks' });
    expect(daySteps(null, [walk(15)])).toEqual({ steps: 1500, from: 'walks' });
    expect(daySteps(null, [])).toEqual({ steps: 0, from: 'walks' });
  });

  it('suggests a goal once there are three days', () => {
    expect(suggestedGoal([4000, 0, 5000])).toBeNull();
    expect(suggestedGoal([4000, 5000, 6000, 0])).toBe(5500);
    expect(stepGoal(mergeWalkSettings(null))).toBe(6000);
    expect(stepGoal(mergeWalkSettings({ goal: 8000 }))).toBe(8000);
  });

  it('syncs walks, step counts and the goal, but not a walk still going on', () => {
    for (const key of [walkKey(DAY, 'a-1'), stepsKey(DAY), 'walk.settings']) expect(isSyncedSetting(key)).toBe(true);
    expect(isSyncedSetting('walk.active')).toBe(false);
  });
});

describe('the walking habit', () => {
  const habit = (dueDate: string, o: Partial<Task> = {}): Task => ({
    id: `h:${dueDate}`, title: 'Walk', projectId: null, status: 'pending', big: false, essential: false, estimateMin: null, minimumVersion: null,
    dueDate, startTime: null, workedSec: 0, missed: false, doneMinimum: false, parked: false, repeat: 'daily', seriesId: 'h',
    createdAt: `${dueDate}T00:00:00.000Z`, completedAt: null, updatedAt: `${dueDate}T00:00:00.000Z`, ...o,
  });
  const days = [{ day: '2026-12-22', steps: 6500 }, { day: '2026-12-21', steps: 7000 }, { day: '2026-12-20', steps: 100 }, { day: '2026-12-19', steps: 9000 }];

  it('ticks each day the goal was reached, making any record that is missing', () => {
    const out = stepTicks([habit('2026-12-20'), habit('2026-12-22')], 'h', days, 6000, []);
    expect(out.map((t) => [t.day, t.open?.id])).toEqual([['2026-12-22', 'h:2026-12-22'], ['2026-12-21', 'h:2026-12-21']]);
  });

  it('leaves alone a day already dealt with, and only notes one ticked by hand', () => {
    const done = habit('2026-12-22', { status: 'done' });
    expect(stepTicks([done], 'h', days, 6000, [])).toEqual([{ key: 'h:2026-12-22', day: '2026-12-22', open: null }]);
    expect(stepTicks([habit('2026-12-22')], 'h', days, 6000, ['h:2026-12-22'])).toEqual([]);
  });

  it('does nothing for a habit that is paused or no longer repeats', () => {
    expect(stepTicks([habit('2026-12-22', { parked: true })], 'h', days, 6000, [])).toEqual([]);
    expect(stepTicks([habit('2026-12-22', { repeat: null })], 'h', days, 6000, [])).toEqual([]);
  });
});
