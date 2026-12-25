/** Facts about the person and their places, entered once and read by every module. */
import { weekdayOf } from './dates';
import type { Id, Task } from './types';
import type { PlannedNotification } from './notifications';

/** Monday to Friday, used until the person says otherwise. */
export const DEFAULT_OFFICE_DAYS = [1, 2, 3, 4, 5];

/** Weight lives with the water settings and wake times with the sleep settings; these are the rest. */
export interface ProfileDetails {
  /** What to call the person. Empty leaves the greeting plain. */
  name: string;
  heightCm: number | null;
  town: string;
  /** Weekdays, 0 is Sunday. */
  officeDays: number[];
  /** "HH:MM". Both are null until set. */
  officeStart: string | null;
  officeEnd: string | null;
  /** Minutes past the start (or before the end) that do not count as late (or early). */
  graceMin: number;
  /** Ask for In and Out at the office hours. */
  officeReminder: boolean;
}

export const DEFAULT_PROFILE_DETAILS: ProfileDetails = { name: '', heightCm: null, town: '', officeDays: DEFAULT_OFFICE_DAYS, officeStart: null, officeEnd: null, graceMin: 10, officeReminder: false };

export const mergeProfileDetails = (saved: Partial<ProfileDetails> | null | undefined): ProfileDetails => ({ ...DEFAULT_PROFILE_DETAILS, ...(saved ?? {}) });

export const isOfficeDay = (day: string, officeDays: number[], leaveDays: string[]) => officeDays.includes(weekdayOf(day)) && !leaveDays.includes(day);

export type PlaceKind = 'home' | 'office' | 'other';

export interface Place {
  id: Id;
  kind: PlaceKind;
  name: string;
  address: string;
}

const KIND_NAME: Record<PlaceKind, string> = { home: 'Home', office: 'Office', other: 'Place' };

export const placeName = (p: Pick<Place, 'kind' | 'name'>) => p.name.trim() || KIND_NAME[p.kind];

/** Home first, then office, then the rest by name. */
export function sortPlaces(places: Place[]): Place[] {
  const rank: Record<PlaceKind, number> = { home: 0, office: 1, other: 2 };
  return [...places].sort((a, b) => rank[a.kind] - rank[b.kind] || placeName(a).localeCompare(placeName(b)));
}

/** The parts of the app that can be taken off Home. */
export interface HomeModules {
  office: boolean;
  water: boolean;
  walking: boolean;
  travel: boolean;
  sleep: boolean;
  focus: boolean;
  money: boolean;
  /** The work timer. Off until chosen. */
  work: boolean;
  /** Bills and renewals. */
  due: boolean;
}

export const mergeHomeModules = (saved: Partial<HomeModules> | null | undefined): HomeModules => ({ office: true, water: true, walking: true, travel: true, sleep: true, focus: true, money: true, work: false, due: true, ...(saved ?? {}) });

/** The next reminder or alarm within a day, for Home. */
export function nextAlert(upcoming: PlannedNotification[], now: Date): PlannedNotification | null {
  const from = now.getTime();
  return upcoming.find((p) => p.kind !== 'test' && Date.parse(p.at) > from && Date.parse(p.at) <= from + 24 * 3600_000) ?? null;
}

/** Today's copies of repeating tasks, open ones first. */
export function habitsToday(tasks: Task[], today: string): Task[] {
  return tasks
    .filter((t) => t.seriesId && t.dueDate === today && !t.parked)
    .sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99'));
}
