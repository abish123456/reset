import type { HomeModules, ProfileDetails } from './profile';
import type { SleepSettings } from './sleep';
import { estimateKey, type TravelMode, type TravelSettings } from './travel';
import type { NotificationSettings, Task } from './types';
import type { WaterSettings } from './water';
import { MAX_WEEK_GOALS, WEEKLY_GOALS } from './weekly';

/**
 * First run: pick the parts you want, answer a few questions about those only, choose the reminders.
 * Tasks are always there.
 */
export type SetupPart = keyof HomeModules;

export const SETUP_PARTS: ReadonlyArray<{ id: SetupPart; label: string; hint: string }> = [
  { id: 'water', label: 'Drinking water', hint: 'A daily target' },
  { id: 'sleep', label: 'Sleep', hint: 'Bedtime and nights' },
  { id: 'walking', label: 'Walking', hint: 'Steps and walks' },
  { id: 'office', label: 'Office', hint: 'In, out, leave' },
  { id: 'travel', label: 'Travel', hint: 'When to leave' },
  { id: 'money', label: 'Money', hint: 'What you spend' },
  { id: 'focus', label: 'Focus', hint: 'Short sessions' },
  { id: 'work', label: 'Work timer', hint: 'Time on projects' },
  { id: 'due', label: 'Bills & dates', hint: 'Rent, renewals' },
];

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

export interface SetupAnswers {
  parts: SetupPart[];
  /** One thing to get done today. May be empty. */
  firstTask: string;
  town: string;
  weightKg: number | null;
  heightCm: number | null;
  wakeTime: string | null;
  officeHours: { start: string; end: string } | null;
  /** Minutes it usually takes from home to the office. */
  travelMin: number | null;
  commuteMode: TravelMode;
  nudge: Nudge;
  reminders: { water: boolean; sleep: boolean; office: boolean; travel: boolean };
}

export interface SetupPlan {
  tasks: Task[];
  profile: OnboardingProfile;
  modules: HomeModules;
  details: Partial<ProfileDetails>;
  water: Partial<WaterSettings>;
  sleep: Partial<SleepSettings>;
  travel: Partial<TravelSettings>;
  notif: Partial<NotificationSettings>;
}

/** Turns the answers into what gets saved. An answer for a part that was not picked is ignored. */
export function planSetup(a: SetupAnswers, ctx: { now: Date; today: string; makeId: () => string }): SetupPlan {
  const has = (p: SetupPart) => a.parts.includes(p);
  const iso = ctx.now.toISOString();
  const title = a.firstTask.trim();
  const tasks: Task[] = title ? [{
    id: ctx.makeId(), title, projectId: null, status: 'pending', big: true, essential: false,
    estimateMin: null, minimumVersion: null, dueDate: ctx.today, startTime: null, workedSec: 0,
    missed: false, doneMinimum: false, parked: false, createdAt: iso, completedAt: null, updatedAt: iso,
  }] : [];
  const modules = Object.fromEntries(SETUP_PARTS.map((p) => [p.id, has(p.id)])) as unknown as HomeModules;

  const hours = (has('office') || has('travel')) ? a.officeHours : null;
  const minutes = has('travel') ? a.travelMin : null;
  const remind = a.nudge !== 'off';
  const town = (has('water') || has('travel')) ? a.town.trim() : '';

  const details: Partial<ProfileDetails> = {};
  if (town) details.town = town;
  if (has('walking') && a.heightCm) details.heightCm = a.heightCm;
  if (hours) { details.officeStart = hours.start; details.officeEnd = hours.end; }
  if (has('office') && hours) details.officeReminder = remind && a.reminders.office;

  const sleep: Partial<SleepSettings> = {};
  if (has('sleep')) {
    if (a.wakeTime) sleep.wakeTime = a.wakeTime;
    sleep.bedReminder = remind && a.reminders.sleep;
  }

  const travel: Partial<TravelSettings> = {};
  if (has('travel')) {
    travel.commuteMode = a.commuteMode;
    if (minutes) {
      travel.estimates = { [estimateKey('home', 'office', a.commuteMode)]: minutes };
      travel.remind = remind && !!hours && a.reminders.travel;
    }
  }

  return {
    tasks,
    profile: { goals: [], doneAt: iso, skipped: false },
    modules,
    details,
    water: has('water') && a.weightKg ? { weightKg: a.weightKg } : {},
    sleep,
    travel,
    notif: { ...nudgeSettings(a.nudge), water: remind && has('water') && a.reminders.water },
  };
}

/** Skipping saves nothing but the fact that it was skipped. */
export const skippedProfile = (now: Date): OnboardingProfile => ({ goals: [], doneAt: now.toISOString(), skipped: true });
