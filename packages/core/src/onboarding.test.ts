import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTIFICATION_SETTINGS, focusGoals, needsOnboarding, nudgeSettings, planSetup, SETUP_PARTS, skippedProfile,
  type SetupAnswers,
} from './index';

const now = new Date(2026, 11, 22, 9, 0);
const ctx = { now, today: '2026-12-22', makeId: () => 'id1' };
const answers = (o: Partial<SetupAnswers> = {}): SetupAnswers => ({
  parts: [], firstTask: '', town: '', weightKg: null, heightCm: null, wakeTime: null, officeHours: null, travelMin: null,
  commuteMode: 'bus', nudge: 'gentle', reminders: { water: true, sleep: true, office: true, travel: true }, ...o,
});

describe('first-time setup', () => {
  it('switches on only what was picked', () => {
    const plan = planSetup(answers({ parts: ['water', 'sleep'] }), ctx);
    expect(plan.modules).toEqual({ water: true, sleep: true, walking: false, office: false, travel: false, money: false, focus: false, work: false, due: false });
    expect(Object.keys(plan.modules)).toHaveLength(SETUP_PARTS.length);
    expect(plan.profile).toMatchObject({ skipped: false, goals: [] });
  });

  it('makes the typed thing the first of the Big 3, and nothing when left empty', () => {
    expect(planSetup(answers({ firstTask: '  Call the bank ' }), ctx).tasks).toMatchObject([{ title: 'Call the bank', big: true, dueDate: '2026-12-22', status: 'pending' }]);
    expect(planSetup(answers(), ctx).tasks).toEqual([]);
  });

  it('ignores answers about parts that were not picked', () => {
    const plan = planSetup(answers({ weightKg: 70, heightCm: 170, town: 'Pune', wakeTime: '06:00', officeHours: { start: '09:30', end: '18:30' }, travelMin: 30 }), ctx);
    expect(plan.details).toEqual({});
    expect(plan.water).toEqual({});
    expect(plan.sleep).toEqual({});
    expect(plan.travel).toEqual({});
    expect(plan.notif.water).toBe(false);
  });

  it('saves what was answered and turns on the reminders that were left on', () => {
    const plan = planSetup(answers({
      parts: ['water', 'sleep', 'walking', 'office', 'travel'], weightKg: 70, heightCm: 170, town: ' Pune ', wakeTime: '06:30',
      officeHours: { start: '09:30', end: '18:30' }, travelMin: 25, reminders: { water: true, sleep: false, office: true, travel: true },
    }), ctx);
    expect(plan.details).toEqual({ town: 'Pune', heightCm: 170, officeStart: '09:30', officeEnd: '18:30', officeReminder: true });
    expect(plan.water).toEqual({ weightKg: 70 });
    expect(plan.sleep).toEqual({ wakeTime: '06:30', bedReminder: false });
    expect(plan.travel).toEqual({ commuteMode: 'bus', estimates: { 'home>office:bus': 25 }, remind: true });
    expect(plan.notif).toMatchObject({ enabled: true, water: true });
  });

  it('needs office hours before it can say when to leave', () => {
    expect(planSetup(answers({ parts: ['travel'], travelMin: 25 }), ctx).travel.remind).toBe(false);
    expect(planSetup(answers({ parts: ['travel'] }), ctx).travel).toEqual({ commuteMode: 'bus' });
  });

  it('turns no reminder on when notifications are off', () => {
    const plan = planSetup(answers({ parts: ['water', 'sleep', 'office', 'travel'], officeHours: { start: '09:00', end: '17:00' }, travelMin: 20, nudge: 'off' }), ctx);
    expect(plan.notif).toEqual({ enabled: false, water: false });
    expect(plan.sleep.bedReminder).toBe(false);
    expect(plan.details.officeReminder).toBe(false);
    expect(plan.travel.remind).toBe(false);
  });
});

describe('notification choice', () => {
  const merged = (p: object) => ({ ...DEFAULT_NOTIFICATION_SETTINGS, ...p });
  it('gentle keeps everything on', () => expect(merged(nudgeSettings('gentle'))).toMatchObject({ enabled: true, reminders: true, missed: true, dailyReset: true, weeklyReset: true }));
  it('evening only drops task reminders but keeps the resets', () => expect(merged(nudgeSettings('evening'))).toMatchObject({ enabled: true, reminders: false, missed: false, escalation: false, dailyReset: true, weeklyReset: true }));
  it('off turns notifications off', () => expect(nudgeSettings('off')).toEqual({ enabled: false }));
});

describe('who gets onboarding', () => {
  it('a new install does', () => expect(needsOnboarding(null, 0)).toBe(true));
  it('anyone with tasks does not, so updates do not interrupt existing use', () => expect(needsOnboarding(null, 3)).toBe(false));
  it('anyone who finished or skipped does not', () => {
    expect(needsOnboarding(skippedProfile(new Date()), 0)).toBe(false);
    expect(needsOnboarding({ goals: ['Money'], doneAt: '2026-12-22T00:00:00Z', skipped: false }, 0)).toBe(false);
  });
});

describe('home focus', () => {
  it('keeps only real weekly goals', () => {
    expect(focusGoals(['Just get started'])).toEqual([]);
    expect(focusGoals(['Money', 'Health and energy'])).toEqual(['Money', 'Health and energy']);
  });
});
