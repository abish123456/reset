import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTIFICATION_SETTINGS, focusGoals, JUST_START, MAX_STARTER_STEPS, needsOnboarding, nudgeSettings, planOnboarding,
  skippedProfile, starterSteps, toggleOnboardingGoal, ONBOARDING_GOALS,
} from './index';

describe('goal picking', () => {
  it('has the five weekly goals and "Just get started"', () => {
    expect(ONBOARDING_GOALS).toHaveLength(6);
    expect(ONBOARDING_GOALS.at(-1)).toBe(JUST_START);
  });
  it('picks and unpicks', () => {
    expect(toggleOnboardingGoal([], 'Money')).toEqual(['Money']);
    expect(toggleOnboardingGoal(['Money'], 'Money')).toEqual([]);
  });
  it('keeps at most three, dropping the oldest', () => {
    expect(toggleOnboardingGoal(['Money', 'Focus and work', 'Health and energy'], 'Study and reading')).toEqual(['Focus and work', 'Health and energy', 'Study and reading']);
  });
  it('"Just get started" stands alone', () => {
    expect(toggleOnboardingGoal(['Money', 'Focus and work'], JUST_START)).toEqual([JUST_START]);
    expect(toggleOnboardingGoal([JUST_START], 'Money')).toEqual(['Money']);
    expect(toggleOnboardingGoal([JUST_START], JUST_START)).toEqual([]);
  });
});

describe('starter steps', () => {
  it('gives nothing for no goal', () => expect(starterSteps([])).toEqual([]));
  it('puts each goal\'s first step first, then the seconds', () => {
    const s = starterSteps(['Money', 'Health and energy']);
    expect(s.map((x) => x.id)).toEqual(['money-log', 'health-water', 'money-limit', 'health-walk']);
  });
  it('never repeats the same step and never goes past five', () => {
    expect(starterSteps([JUST_START]).map((x) => x.title)).toEqual(['Drink a glass of water', "Write tomorrow's top 3", 'Take a 5-minute walk']);
    const many = starterSteps(['Focus and work', 'Money', 'Health and energy']);
    expect(many.length).toBeLessThanOrEqual(MAX_STARTER_STEPS);
    expect(new Set(many.map((x) => x.title.toLowerCase())).size).toBe(many.length);
    expect(many).toHaveLength(5);
  });
  it('every step is small and has a smaller version', () => {
    for (const g of ONBOARDING_GOALS) for (const s of starterSteps([g])) {
      expect(s.estimateMin).toBeLessThanOrEqual(15);
      expect(s.minimumVersion.length).toBeGreaterThan(0);
      expect(s.goal).toBe(g);
    }
  });
  it('ignores an unknown goal', () => expect(starterSteps(['Nope'])).toEqual([]));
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

describe('planning', () => {
  const now = new Date(2026, 11, 22, 9, 0);
  let n = 0;
  const base = { now, today: '2026-12-22', makeId: () => `id${++n}` };
  it('makes tasks for the chosen steps only, the first as the Big 3', () => {
    const plan = planOnboarding({ ...base, goals: ['Money', 'Health and energy'], stepIds: ['health-water', 'money-limit'], nudge: 'gentle' });
    expect(plan.tasks.map((t) => t.title)).toEqual(['Drink a glass of water', 'Set a daily spending limit in Money']);
    expect(plan.tasks[0]).toMatchObject({ big: true, dueDate: '2026-12-22', estimateMin: 1, status: 'pending', minimumVersion: 'Take a few sips', parked: false });
    expect(plan.tasks[1]).toMatchObject({ big: false, dueDate: '2026-12-22' });
    expect(new Set(plan.tasks.map((t) => t.id)).size).toBe(2);
  });
  it('ignores step ids that do not belong to the chosen goals', () => {
    expect(planOnboarding({ ...base, goals: ['Money'], stepIds: ['health-water'], nudge: 'off' }).tasks).toEqual([]);
  });
  it('saves the goals (at most three) and the nudge', () => {
    const plan = planOnboarding({ ...base, goals: ['Money', 'Focus and work', 'Health and energy', 'Study and reading'], stepIds: [], nudge: 'off' });
    expect(plan.profile).toMatchObject({ skipped: false });
    expect(plan.profile.goals).toHaveLength(3);
    expect(plan.notif).toEqual({ enabled: false });
  });
  it('picking no steps still finishes', () => expect(planOnboarding({ ...base, goals: ['Money'], stepIds: [], nudge: 'gentle' }).tasks).toEqual([]));
});

describe('home focus', () => {
  it('leaves out "Just get started"', () => {
    expect(focusGoals([JUST_START])).toEqual([]);
    expect(focusGoals(['Money', 'Health and energy'])).toEqual(['Money', 'Health and energy']);
  });
});
