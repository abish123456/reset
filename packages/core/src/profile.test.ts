import { describe, expect, it } from 'vitest';
import { daysLabel } from './alarms';
import type { PlannedNotification } from './notifications';
import { habitsToday, isOfficeDay, mergeHomeModules, mergeProfileDetails, nextAlert, placeName, sortPlaces } from './profile';
import { bedtimeBefore, DEFAULT_SLEEP_SETTINGS, isFreeDay } from './sleep';
import { isSyncedSetting } from './sync';
import type { Task } from './types';

// 22 December 2026 is a Tuesday, 26 December a Saturday.
describe('profile', () => {
  it('starts with Monday to Friday and no office hours', () => {
    expect(mergeProfileDetails(null)).toMatchObject({ officeDays: [1, 2, 3, 4, 5], officeStart: null, officeEnd: null });
  });

  it('knows an office day from a leave day or a day off', () => {
    expect(isOfficeDay('2026-12-22', [1, 2, 3, 4, 5], [])).toBe(true);
    expect(isOfficeDay('2026-12-22', [1, 2, 3, 4, 5], ['2026-12-22'])).toBe(false);
    expect(isOfficeDay('2026-12-26', [1, 2, 3, 4, 5], [])).toBe(false);
  });

  it('wakes by office days, so a working Saturday counts', () => {
    expect(isFreeDay('2026-12-26', [])).toBe(true);
    expect(isFreeDay('2026-12-26', [], [1, 2, 3, 4, 5, 6])).toBe(false);
    expect(bedtimeBefore('2026-12-26', DEFAULT_SLEEP_SETTINGS, [], [6]).getHours()).toBe(22);
    expect(bedtimeBefore('2026-12-22', DEFAULT_SLEEP_SETTINGS, [], [6]).getHours()).toBe(23);
  });

  it('names and orders places', () => {
    const places = [{ id: 'c', kind: 'other' as const, name: 'Gym', address: '' }, { id: 'b', kind: 'office' as const, name: '', address: '' }, { id: 'a', kind: 'home' as const, name: ' ', address: '' }];
    expect(sortPlaces(places).map(placeName)).toEqual(['Home', 'Office', 'Gym']);
  });

  it('labels a set of weekdays', () => {
    expect(daysLabel([1, 2, 3, 4, 5])).toBe('Weekdays');
    expect(daysLabel([1, 2, 3, 4, 5, 6])).toBe('Mon, Tue, Wed, Thu, Fri, Sat');
    expect(daysLabel([])).toBe('None');
  });

  it('shows every part until one is switched off, except the work timer', () => {
    expect(mergeHomeModules({ money: false })).toEqual({ office: true, water: true, walking: true, travel: true, sleep: true, focus: true, money: false, work: false, due: true });
  });

  it('syncs what belongs to the person', () => {
    for (const key of ['profile.details', 'places', 'home.modules']) expect(isSyncedSetting(key)).toBe(true);
  });
});

describe('next alert', () => {
  const at = (iso: string, kind = 'water') => ({ key: iso, at: iso, kind, title: '', body: '', taskId: null }) as PlannedNotification;
  const now = new Date('2026-12-22T10:00:00.000Z');

  it('is the first one still to come within a day', () => {
    expect(nextAlert([at('2026-12-22T09:00:00.000Z'), at('2026-12-22T11:00:00.000Z'), at('2026-12-22T12:00:00.000Z')], now)?.at).toBe('2026-12-22T11:00:00.000Z');
    expect(nextAlert([at('2026-12-23T11:00:00.000Z')], now)).toBeNull();
    expect(nextAlert([], now)).toBeNull();
  });
});

describe('habits today', () => {
  const task = (id: string, o: Partial<Task>) => ({ id, title: id, status: 'pending', dueDate: '2026-12-22', startTime: null, parked: false, ...o }) as Task;

  it('lists today\'s repeating tasks, open ones first', () => {
    const tasks = [task('done', { seriesId: 's1', status: 'done' }), task('once', {}), task('open', { seriesId: 's2' }), task('old', { seriesId: 's3', dueDate: '2026-12-21' })];
    expect(habitsToday(tasks, '2026-12-22').map((t) => t.id)).toEqual(['open', 'done']);
  });
});
