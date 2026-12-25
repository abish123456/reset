/** Shared shapes. IDs are client-generated UUIDs so the app works offline and syncs later. */
export type Id = string;

export type TaskStatus = 'pending' | 'progress' | 'paused' | 'done';

/** How often a task comes back. "weekly:1" is every Monday (0 is Sunday). */
export type Repeat = 'daily' | 'weekdays' | `weekly:${number}`;

export interface Task {
  id: Id;
  title: string;
  projectId: Id | null; // null = Inbox
  status: TaskStatus;
  /** One of today's Big 3. */
  big: boolean;
  /** Essential tasks stay visible in Bad Day Mode. */
  essential: boolean;
  /** Planned minutes. */
  estimateMin: number | null;
  /** The smallest step that still counts ("2-minute version"). */
  minimumVersion: string | null;
  dueDate: string | null; // YYYY-MM-DD
  /** Planned start on the due day, 24-hour "HH:MM". With estimateMin it puts the task on the Today timeline. */
  startTime: string | null;
  /** Seconds of tracked work. */
  workedSec: number;
  missed: boolean;
  /** Done by doing only the smallest version. Counts as done and keeps streaks alive. */
  doneMinimum: boolean;
  /** Parked tasks wait quietly. Nothing is ever deleted. */
  parked: boolean;
  createdAt: string; // ISO
  completedAt: string | null;
  updatedAt: string;
  /** Set on a repeating task. Missing or null means it happens once. */
  repeat?: Repeat | null;
  /** Shared by every day's record of one repeating task. */
  seriesId?: Id | null;
}

export interface Project {
  id: Id;
  name: string;
  goal: string;
}

export type AttendanceStatus = 'office' | 'wfh' | 'leave' | 'half-day';

export const EXPENSE_CATEGORIES = ['Food and drink', 'Transport', 'Groceries', 'Shopping', 'Bills', 'Health', 'Fun', 'Other'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const PAY_METHODS = ['Cash', 'UPI', 'Card'] as const;
export type PayMethod = (typeof PAY_METHODS)[number];

export interface Expense {
  id: Id;
  title: string;
  category: ExpenseCategory;
  pay: PayMethod;
  amount: number;
  day: string; // YYYY-MM-DD
  createdAt: string; // ISO
}

export type PauseTag = 'Need' | 'Want' | 'Impulse';
export type PauseStatus = 'waiting' | 'skipped' | 'saved' | 'bought';

/** A purchase put on hold for 24 hours so the decision is made with a clear head. */
export interface PurchasePause {
  id: Id;
  title: string;
  amount: number;
  tag: PauseTag;
  createdAt: string; // ISO
  endsAt: string; // ISO, when the cooling-off is over
  status: PauseStatus;
  decidedAt: string | null;
}

/** Limits and the optional savings goal. All amounts are whole rupees. */
export interface MoneySettings {
  dailyLimit: number;
  weeklyLimit: number;
  goalName: string;
  goalTarget: number;
  goalSaved: number;
  /** A month's budget for wants (shopping and fun). 0 leaves it off. */
  wantsBudget: number;
}

export const DEFAULT_MONEY_SETTINGS: MoneySettings = { dailyLimit: 1000, weeklyLimit: 6000, goalName: '', goalTarget: 0, goalSaved: 0, wantsBudget: 10000 };

export interface NotificationSettings {
  enabled: boolean;
  reminders: boolean;
  missed: boolean;
  dailyReset: boolean;
  weeklyReset: boolean;
  purchasePause: boolean;
  escalation: boolean;
  /** Max reminders per activity, 1 to 3. */
  maxPerActivity: 1 | 2 | 3;
  quietHours: boolean;
  quietFrom: string; // HH:MM
  quietTo: string; // HH:MM
  holdDuringFocus: boolean;
  /** Sound and vibration with reminders. Alarms always ring. */
  sound: boolean;
  /** Minutes a snoozed reminder waits. */
  snoozeMin: 5 | 10 | 15 | 30;
  /** Reminders to drink water, spaced through the day. */
  water: boolean;
  /** 0 spreads what is left over the time left. */
  waterEveryHours: 0 | 1 | 2 | 3;
  waterFrom: string; // HH:MM
  waterTo: string; // HH:MM
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  reminders: true,
  missed: true,
  dailyReset: true,
  weeklyReset: true,
  purchasePause: true,
  escalation: true,
  maxPerActivity: 3,
  quietHours: true,
  quietFrom: '22:30',
  quietTo: '07:00',
  holdDuringFocus: true,
  sound: true,
  snoozeMin: 10,
  water: false,
  waterEveryHours: 0,
  waterFrom: '09:00',
  waterTo: '21:00',
};

/** One tap on "What got in the way?". Feeds the weekly review and Insights. */
export const SKIP_REASONS = ['Tired', 'Busy', 'Forgot', 'Not in the mood', 'Unwell', 'Plans changed', 'Other'] as const;
export type SkipReason = (typeof SKIP_REASONS)[number];

/** One finished focus session. Only sessions with at least a little real time are kept. */
export interface FocusSession {
  id: Id;
  taskId: Id | null;
  title: string;
  minutes: number;
  startedAt: string; // ISO
  /** How many times it was paused. Missing when never. */
  interruptions?: number;
}

/** A stray thought parked during a session so it does not pull you away. */
export interface ParkedThought {
  id: Id;
  text: string;
  createdAt: string; // ISO
}

export interface SkipRecord {
  id: Id;
  taskId: Id | null;
  reason: SkipReason;
  createdAt: string; // ISO
}
