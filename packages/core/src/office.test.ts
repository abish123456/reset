import { describe, expect, it } from 'vitest';
import { confirmLabel, moduleLabel, planNotifications } from './notifications';
import { dayType, earlyMin, EMPTY_DAY, lateMin, monthDays, monthSummary, officeReminders, restDays, shiftMonth, workedMin, type OfficeDay } from './office';
import { isSyncedSetting } from './sync';
import { DEFAULT_NOTIFICATION_SETTINGS } from './types';

// 22 December 2026 is a Tuesday.
const WEEK = [1, 2, 3, 4, 5];
const day = (o: Partial<OfficeDay>): OfficeDay => ({ ...EMPTY_DAY, start: '09:30', end: '18:30', ...o });

describe('office day', () => {
  it('works out what a day was', () => {
    expect(dayType('2026-12-22', undefined, WEEK, [])).toBeNull();
    expect(dayType('2026-12-26', undefined, WEEK, [])).toBe('weekoff');
    expect(dayType('2026-12-26', day({ type: 'office' }), WEEK, [])).toBe('office');
    expect(dayType('2026-12-22', day({ type: 'office' }), WEEK, ['2026-12-22'])).toBe('leave');
    // Leave taken off elsewhere is gone from here too.
    expect(dayType('2026-12-22', day({ type: 'leave' }), WEEK, [])).toBeNull();
  });

  it('counts time worked less breaks, past midnight too', () => {
    expect(workedMin(day({ in: '09:30', out: '18:30', breakMin: 45 }))).toBe(495);
    expect(workedMin(day({ in: '22:00', out: '06:00' }))).toBe(480);
    expect(workedMin(day({ in: '09:30' }))).toBeNull();
  });

  it('is late or early only past the grace time, and only at the office', () => {
    expect(lateMin('office', day({ in: '09:40' }), 10)).toBe(0);
    expect(lateMin('office', day({ in: '09:42' }), 10)).toBe(12);
    expect(lateMin('office', day({ in: '09:00' }), 10)).toBe(0);
    expect(lateMin('wfh', day({ in: '11:00' }), 10)).toBe(0);
    expect(earlyMin('office', day({ out: '17:00' }), 10)).toBe(90);
    expect(earlyMin('office', day({ out: '19:00' }), 10)).toBe(0);
    expect(lateMin('office', day({ in: '10:00', start: null }), 10)).toBe(0);
  });
});

describe('month', () => {
  it('lists the days and moves between months', () => {
    expect(monthDays('2027-02')).toHaveLength(28);
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  });

  it('counts the month so far', () => {
    const log = {
      '2026-12-14': day({ type: 'office', in: '09:45', out: '18:30', breakMin: 30 }),
      '2026-12-15': day({ type: 'wfh', in: '10:00', out: '18:00' }),
      '2026-12-16': day({ type: 'half-day', in: '09:30', out: '13:30' }),
      '2026-12-17': day({ type: 'holiday' }),
      '2026-12-21': day({ type: 'office', in: '09:30', out: '17:00' }),
      '2026-12-28': day({ type: 'office' }), // still to come
    };
    const s = monthSummary('2026-12', log, WEEK, ['2026-12-18', '2026-12-31'], '2026-12-22', 10);
    expect(s).toMatchObject({ office: 2, wfh: 1, halfDay: 1, holiday: 1, leave: 1, unmarked: 0, worked: 3.5, lateDays: 1, earlyDays: 1 });
    expect(s.weekoff).toBe(6);
    expect(s.workedMin).toBe(495 + 480 + 240 + 450);
  });

  it('points out office days left blank since the first record', () => {
    const s = monthSummary('2026-12', { '2026-12-17': day({ type: 'office' }) }, WEEK, [], '2026-12-22', 10);
    expect(s.unmarked).toBe(2); // the 18th and 21st; today is not counted yet
  });

  it('treats holidays and week offs as rest days', () => {
    expect(restDays({ '2026-12-22': day({ type: 'holiday' }), '2026-12-23': day({ type: 'office' }) }, ['2026-12-24']).sort()).toEqual(['2026-12-22', '2026-12-24']);
  });
});

describe('office reminders', () => {
  const plan = { remind: true, start: '09:30', end: '18:30', officeDays: WEEK, log: {} };

  it('asks for In and Out on a working day only', () => {
    expect(officeReminders('2026-12-22', plan, []).map((r) => r.kind)).toEqual(['office-in', 'office-out']);
    expect(officeReminders('2026-12-26', plan, [])).toEqual([]);
    expect(officeReminders('2026-12-22', plan, ['2026-12-22'])).toEqual([]);
    expect(officeReminders('2026-12-22', { ...plan, log: { '2026-12-22': day({ type: 'holiday' }) } }, [])).toEqual([]);
    expect(officeReminders('2026-12-22', { ...plan, remind: false }, [])).toEqual([]);
  });

  it('does not ask for what is already recorded', () => {
    expect(officeReminders('2026-12-22', { ...plan, log: { '2026-12-22': day({ type: 'office', in: '09:00' }) } }, []).map((r) => r.kind)).toEqual(['office-out']);
    expect(officeReminders('2026-12-22', { ...plan, log: { '2026-12-22': day({ type: 'half-day' }) } }, []).map((r) => r.kind)).toEqual(['office-in']);
  });

  it('goes through the shared reminder plan', () => {
    const now = new Date(2026, 11, 22, 8, 0);
    const out = planNotifications([], {
      now, settings: DEFAULT_NOTIFICATION_SETTINGS, badDay: false, leaveDays: [], focusUntil: null, dayClosed: false, weekClosed: false, office: plan,
    });
    const mine = out.filter((p) => p.kind === 'office-in' || p.kind === 'office-out');
    // Tuesday to Friday, then Monday: five working days in the week ahead.
    expect(mine).toHaveLength(10);
    expect(new Date(mine[0]!.at).getHours()).toBe(9);
    expect(confirmLabel('office-in')).toBe("I'm in");
    expect(moduleLabel('office-out')).toBe('Office');
    expect(isSyncedSetting('office:2026-12-22')).toBe(true);
  });
});
