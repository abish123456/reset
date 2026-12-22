import type { NotificationSettings, Task } from './types';
import { MAX_WEEK_GOALS, toggleGoal, WEEKLY_GOALS } from './weekly';

/** Goal-first onboarding: say what you want to fix, get a few tiny steps for it, choose how reminders behave. */
export const JUST_START = 'Just get started';
export const ONBOARDING_GOALS = [...WEEKLY_GOALS, JUST_START] as const;
export const MAX_STARTER_STEPS = 5;

/** Pick or unpick a goal. "Just get started" stands alone: picking it clears the rest, and picking anything else clears it. */
export function toggleOnboardingGoal(goals: string[], g: string): string[] {
  if (g === JUST_START) return goals.includes(JUST_START) ? [] : [JUST_START];
  return toggleGoal(goals.filter((x) => x !== JUST_START), g);
}

export interface StarterStep {
  id: string;
  title: string;
  estimateMin: number;
  /** The smaller version for a rough day. */
  minimumVersion: string;
  goal: string;
}

const step = (goal: string, id: string, title: string, estimateMin: number, minimumVersion: string): StarterStep => ({ id, goal, title, estimateMin, minimumVersion });

/** Two tiny steps per goal. The first is the easiest way in. */
const STEPS: Record<string, StarterStep[]> = {
  'Focus and work': [
    step('Focus and work', 'focus-one', 'Write down the one task that matters most today', 5, 'Write just its name'),
    step('Focus and work', 'focus-ten', 'Work on it for 10 focused minutes', 10, 'Work on it for 2 minutes'),
  ],
  Money: [
    step('Money', 'money-log', "Log what you've spent today so far", 3, 'Log one expense'),
    step('Money', 'money-limit', 'Set a daily spending limit in Money', 3, 'Open Money and look at the limit'),
  ],
  'Health and energy': [
    step('Health and energy', 'health-water', 'Drink a glass of water', 1, 'Take a few sips'),
    step('Health and energy', 'health-walk', 'Walk for 5 minutes', 5, 'Stand up and stretch'),
  ],
  'Study and reading': [
    step('Study and reading', 'study-read', 'Read for 10 minutes', 10, 'Read one page'),
    step('Study and reading', 'study-learn', 'Write down one thing you learned', 3, 'Write a few words'),
  ],
  'Sleep and routine': [
    step('Sleep and routine', 'sleep-bed', "Pick a bedtime for tonight", 2, 'Just think of a time'),
    step('Sleep and routine', 'sleep-phone', 'Put your phone away 15 minutes before bed', 15, 'Put it away for 5 minutes'),
  ],
  [JUST_START]: [
    step(JUST_START, 'start-water', 'Drink a glass of water', 1, 'Take a few sips'),
    step(JUST_START, 'start-top3', "Write tomorrow's top 3", 5, 'Write just one'),
    step(JUST_START, 'start-walk', 'Take a 5-minute walk', 5, 'Stand up and stretch'),
  ],
};

/** A short starter pack for the chosen goals: each goal's first step, then second steps, no repeats, at most five. */
export function starterSteps(goals: string[]): StarterStep[] {
  const lists = goals.map((g) => STEPS[g] ?? []);
  const out: StarterStep[] = [];
  const seen = new Set<string>();
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest && out.length < MAX_STARTER_STEPS; i++) {
    for (const list of lists) {
      const s = list[i];
      if (!s || seen.has(s.title.toLowerCase()) || out.length >= MAX_STARTER_STEPS) continue;
      seen.add(s.title.toLowerCase());
      out.push(s);
    }
  }
  return out;
}

/** How much RE:SET should speak up. */
export const NUDGES = [
  { id: 'gentle', label: 'Gentle reminders', hint: 'Task reminders, a missed-task note and the evening Daily Reset' },
  { id: 'evening', label: 'Evening only', hint: 'Just the Daily Reset and Weekly Reset prompts' },
  { id: 'off', label: 'No notifications', hint: 'You can turn them on later in Settings' },
] as const;
export type Nudge = (typeof NUDGES)[number]['id'];

export function nudgeSettings(n: Nudge): Partial<NotificationSettings> {
  switch (n) {
    case 'gentle': return { enabled: true, reminders: true, missed: true, escalation: true };
    case 'evening': return { enabled: true, reminders: false, missed: false, escalation: false, dailyReset: true, weeklyReset: true };
    case 'off': return { enabled: false };
  }
}

/** What is saved once onboarding is finished or skipped. Its presence means "do not show onboarding again". */
export interface OnboardingProfile {
  goals: string[];
  doneAt: string; // ISO
  skipped: boolean;
}

/** Only a brand new install gets onboarding: nothing saved yet and no tasks. */
export const needsOnboarding = (profile: OnboardingProfile | null, taskCount: number): boolean => profile === null && taskCount === 0;

/** The goals that can also be this week's focus on Home. "Just get started" is not one of them. */
export const focusGoals = (goals: string[]): string[] => goals.filter((g) => (WEEKLY_GOALS as readonly string[]).includes(g)).slice(0, MAX_WEEK_GOALS);

export interface OnboardingPlan {
  tasks: Task[];
  profile: OnboardingProfile;
  notif: Partial<NotificationSettings>;
}

/** Turns the three answers into what gets saved. The first step is today's Big 3 and the rest are due today too. */
export function planOnboarding(input: { goals: string[]; stepIds: string[]; nudge: Nudge; now: Date; today: string; makeId: () => string }): OnboardingPlan {
  const chosen = starterSteps(input.goals).filter((s) => input.stepIds.includes(s.id));
  const iso = input.now.toISOString();
  const tasks: Task[] = chosen.map((s, i) => ({
    id: input.makeId(), title: s.title, projectId: null, status: 'pending', big: i === 0, essential: false,
    estimateMin: s.estimateMin, minimumVersion: s.minimumVersion, dueDate: input.today, startTime: null, workedSec: 0,
    missed: false, doneMinimum: false, parked: false, createdAt: iso, completedAt: null, updatedAt: iso,
  }));
  return {
    tasks,
    profile: { goals: input.goals.slice(0, MAX_WEEK_GOALS), doneAt: iso, skipped: false },
    notif: nudgeSettings(input.nudge),
  };
}

/** Skipping saves nothing but the fact that it was skipped. */
export const skippedProfile = (now: Date): OnboardingProfile => ({ goals: [], doneAt: now.toISOString(), skipped: true });

