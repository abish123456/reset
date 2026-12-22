import { describe, expect, it } from 'vitest';
import {
  alarmDaysLabel, answeredId, bedtimeBefore, clockLabel, confirmLabel, drinkKey, drinksOn, isNight, isOver, isSyncedSetting, mergeSettings, mergeSleepSettings,
  mergeWaterSettings, nightFromTimes, parseQuickAdd, planNotifications, scheduleAlarm, sleepStats, sleptMin, snoozeAgain, totalMl, volumeLabel, waterMinutes, waterTarget,
  type Alarm, type PlanContext,
} from './index';

const TODAY = '2026-12-22'; // a Tuesday
const at = (h: number, m = 0, day = 22) => new Date(2026, 11, day, h, m);
const quiet = mergeSettings({ dailyReset: false, weeklyReset: false });
const ctx = (o: Partial<PlanContext> = {}): PlanContext => ({ now: at(8), settings: quiet, badDay: false, leaveDays: [], focusUntil: null, dayClosed: false, ...o });
const alarm = (o: Partial<Alarm> = {}): Alarm => ({ id: 'x', label: 'Medicine', time: '06:00', days: [0, 1, 2, 3, 4, 5, 6], date: null, on: true, snoozeMin: 15, ...o });

describe('water', () => {
  it('works out a target from weight, exercise and heat, inside sensible limits', () => {
    const s = mergeWaterSettings({ weightKg: 70, exerciseMin: 30, hotDay: TODAY });
    expect(waterTarget(s, TODAY).ml).toBe(3160);
    expect(waterTarget(s, '2026-12-23').ml).toBe(2660);
    expect(waterTarget(mergeWaterSettings(null), TODAY)).toMatchObject({ ml: 2000, from: 'usual' });
    expect(waterTarget(mergeWaterSettings({ weightKg: 40 }), TODAY)).toMatchObject({ ml: 1500, limited: true });
    expect(waterTarget(mergeWaterSettings({ weightKg: 150 }), TODAY).ml).toBe(4000);
    expect(waterTarget(mergeWaterSettings({ weightKg: 70, ownTargetMl: 5000 }), TODAY).ml).toBe(5000);
  });

  it('adds up separate drink records, keeping old glass counts and ignoring removed drinks', () => {
    const settings = {
      [`water:${TODAY}`]: 2,
      [drinkKey(TODAY, 'b')]: { at: at(11).toISOString(), ml: 150 },
      [drinkKey(TODAY, 'a')]: { at: at(9).toISOString(), ml: 500 },
      [drinkKey(TODAY, 'gone')]: { at: at(10).toISOString(), ml: 0 },
      [drinkKey('2026-12-21', 'c')]: { at: at(9, 0, 21).toISOString(), ml: 250 },
    };
    const drinks = drinksOn(settings, TODAY);
    expect(drinks.map((d) => d.id)).toEqual(['earlier', 'a', 'b']);
    expect(totalMl(drinks)).toBe(1150);
    expect(isSyncedSetting(drinkKey(TODAY, '9b2f-11'))).toBe(true);
    expect(volumeLabel(750)).toBe('750 ml');
    expect(volumeLabel(2310)).toBe('2.31 L');
  });

  it('spreads the cups left over the time left, never closer than 45 minutes', () => {
    const base = { from: 9 * 60, to: 21 * 60, everyHours: 0 as const, targetMl: 2000, drunkMl: 0, cupMl: 250, lastDrinkMin: null };
    expect(waterMinutes(base).slice(0, 3)).toEqual([540, 630, 720]);
    // Six cups left from 13:00: every 80 minutes after the last drink.
    expect(waterMinutes({ ...base, drunkMl: 500, lastDrinkMin: 13 * 60 }).slice(0, 2)).toEqual([860, 940]);
    expect(waterMinutes({ ...base, lastDrinkMin: 20 * 60 })).toEqual([1245]);
    expect(waterMinutes({ ...base, drunkMl: 2000 })).toEqual([]);
    expect(waterMinutes({ ...base, everyHours: 3, lastDrinkMin: 11 * 60 + 50 })).toEqual([540, 900, 1080, 1260]);
  });

  it('reads an amount typed into quick add', () => {
    expect(parseQuickAdd('drank 500 ml')).toMatchObject({ kind: 'water', ml: 500 });
    expect(parseQuickAdd('300ml water')).toMatchObject({ kind: 'water', ml: 300 });
    expect(parseQuickAdd('drank 1 litre')).toMatchObject({ kind: 'water', ml: 1000 });
    expect(parseQuickAdd('drank 2 glasses').ml).toBeNull();
  });
});

describe('sleep', () => {
  it('counts across midnight and takes off the time to fall asleep', () => {
    const n = nightFromTimes(TODAY, '23:15', '07:00');
    expect(n.bedAt.getDate()).toBe(21);
    expect(sleptMin({ bedAt: n.bedAt.toISOString(), wakeAt: n.wakeAt.toISOString() })).toBe(450);
    expect(nightFromTimes(TODAY, '00:30', '07:00').bedAt.getDate()).toBe(22);
    expect(isNight(n.bedAt, n.wakeAt)).toBe(true);
    expect(isNight(at(7), at(7, 10))).toBe(false);
  });

  it('suggests a bedtime from the wake time, later on free days', () => {
    const s = mergeSleepSettings({ wakeTime: '07:50', freeWakeTime: '09:00' });
    expect(clockLabel(bedtimeBefore(TODAY, s, []).toISOString())).toBe('23:35');
    expect(clockLabel(bedtimeBefore('2026-12-26', s, []).toISOString())).toBe('00:45');
    expect(clockLabel(bedtimeBefore(TODAY, s, [TODAY]).toISOString())).toBe('00:45');
  });

  it('gives an average, the sleep owed and how steady the times are', () => {
    const night = (day: number, bed: string, wake: string) => {
      const n = nightFromTimes(`2026-12-${day}`, bed, wake);
      return { bedAt: n.bedAt.toISOString(), wakeAt: n.wakeAt.toISOString() };
    };
    const steady = sleepStats([night(20, '23:00', '07:15'), night(21, '23:20', '07:00'), night(22, '23:10', '07:10')], 480);
    expect(steady).toMatchObject({ nights: 3, consistency: 'steady', goalNights: 1 });
    expect(sleepStats([night(20, '22:00', '07:00'), night(21, '01:00', '07:00'), night(22, '23:00', '07:00')], 480)).toMatchObject({ consistency: 'irregular', debtMin: 150 });
    expect(sleepStats([night(22, '23:00', '07:00')], 480).consistency).toBeNull();
  });
});

describe('alarms and sleep reminders', () => {
  it('rings at the set time even in quiet hours, on leave and in Bad Day Mode, a week ahead', () => {
    const plan = planNotifications([], ctx({ alarms: [alarm()], leaveDays: ['2026-12-23'], badDay: true }));
    expect(plan).toHaveLength(6);
    expect(plan[0]).toMatchObject({ key: 'alarm:x:2026-12-23', kind: 'alarm', title: 'Medicine', snoozeMin: 15 });
    expect(clockLabel(plan[0]!.at)).toBe('06:00');
    expect(planNotifications([], ctx({ alarms: [alarm({ on: false })] }))).toEqual([]);
    expect(planNotifications([], ctx({ alarms: [alarm()], settings: mergeSettings({ enabled: false }) }))).toEqual([]);
  });

  it('sets the day of a one-time alarm and says when it is over', () => {
    expect(scheduleAlarm(alarm({ days: [], time: '09:00' }), at(8)).date).toBe(TODAY);
    const later = scheduleAlarm(alarm({ days: [], time: '07:00' }), at(8));
    expect(later.date).toBe('2026-12-23');
    expect(alarmDaysLabel(later, at(8))).toBe('Once, tomorrow');
    expect(isOver(later, at(7, 1, 23))).toBe(true);
    expect(alarmDaysLabel(alarm({ days: [1, 2, 3, 4, 5] }), at(8))).toBe('Weekdays');
  });

  it('plans bedtime and wake reminders, leaving out what has already happened', () => {
    const settings = mergeSleepSettings({ bedReminder: true, wakeReminder: true });
    const sleep = { settings, inBed: false, lastWakeDay: TODAY };
    const plan = planNotifications([], ctx({ now: at(6), sleep }));
    expect(plan.filter((p) => p.kind === 'wake')[0]!.key).toBe('wake:2026-12-23');
    expect(plan[0]).toMatchObject({ key: `bed:${TODAY}`, kind: 'bedtime' });
    expect(clockLabel(plan[0]!.at)).toBe('22:15');
    expect(planNotifications([], ctx({ now: at(6), sleep: { ...sleep, inBed: true } })).some((p) => p.key === `bed:${TODAY}`)).toBe(false);
  });

  it('does not send an answered reminder again, but does once it moves', () => {
    const base = ctx({ alarms: [alarm({ time: '09:00' })] });
    const first = planNotifications([], base)[0]!;
    const answered = [answeredId(first)];
    expect(planNotifications([], { ...base, answered }).some((p) => p.key === first.key)).toBe(false);
    expect(planNotifications([], { ...base, answered, alarms: [alarm({ time: '10:00' })] })[0]!.key).toBe(first.key);
  });

  it('snoozes anything, from now or from its own later time', () => {
    const p = planNotifications([], ctx({ alarms: [alarm({ time: '09:00' })] }))[0]!;
    const once = snoozeAgain(p, at(9, 2), 5);
    expect(clockLabel(once.at)).toBe('09:07');
    expect(once).toMatchObject({ kind: 'alarm', title: 'Medicine', snoozeMin: 15 });
    const twice = snoozeAgain(once, at(9, 8), 5);
    expect(twice.key.startsWith(`snooze:alarm:x:${TODAY}:`)).toBe(true);
    expect(twice.key.match(/snooze/g)).toHaveLength(1);
    expect(clockLabel(snoozeAgain(p, at(8), 10).at)).toBe('09:10');
    expect(confirmLabel('water')).toBe('I drank it');
    expect(confirmLabel('ritual')).toBeNull();
  });
});
