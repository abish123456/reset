/** Shared shapes. IDs are client-generated UUIDs so the app works offline and syncs later. */
export type Id = string;

export type TaskStatus = 'pending' | 'progress' | 'paused' | 'done';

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
}

export interface Project {
  id: Id;
  name: string;
  goal: string;
}

export type AttendanceStatus = 'office' | 'wfh' | 'leave' | 'half-day';

export type ExpenseCategory = 'Food and drink' | 'Transport' | 'Groceries' | 'Other';
export type PayMethod = 'Cash' | 'UPI' | 'Card';

export interface Expense {
  id: Id;
  title: string;
  category: ExpenseCategory;
  pay: PayMethod;
  amount: number;
  date: string; // YYYY-MM-DD
}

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
