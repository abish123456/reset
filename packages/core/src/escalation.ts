import type { NotificationSettings } from './types';

/**
 * The reminder ladder: reminder -> +10 min follow-up -> +30 min last nudge -> quietly marked missed.
 * Wording stays neutral. Never more than `maxPerActivity` notifications per activity.
 */
export type LadderStep = 'reminder' | 'follow-up' | 'last-nudge' | 'missed';

export interface ScheduledStep {
  step: LadderStep;
  /** Minutes after the planned time. */
  offsetMin: number;
  /** True if this step sends a notification. `missed` is recorded silently. */
  notify: boolean;
}

const LADDER: ReadonlyArray<{ step: LadderStep; offsetMin: number }> = [
  { step: 'reminder', offsetMin: 0 },
  { step: 'follow-up', offsetMin: 10 },
  { step: 'last-nudge', offsetMin: 30 },
];

export function planLadder(s: Pick<NotificationSettings, 'escalation' | 'maxPerActivity'>): ScheduledStep[] {
  const count = s.escalation ? s.maxPerActivity : 1;
  const steps: ScheduledStep[] = LADDER.slice(0, count).map((x) => ({ ...x, notify: true }));
  const last = steps[steps.length - 1]!;
  // 30 minutes after the last notification the item is quietly marked missed. No extra alert.
  steps.push({ step: 'missed', offsetMin: last.offsetMin + 30, notify: false });
  return steps;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/** Is this clock time inside quiet hours? Handles ranges that cross midnight (22:30 -> 07:00). */
export function isQuiet(at: Date, s: Pick<NotificationSettings, 'quietHours' | 'quietFrom' | 'quietTo'>): boolean {
  if (!s.quietHours) return false;
  const now = at.getHours() * 60 + at.getMinutes();
  const from = toMinutes(s.quietFrom);
  const to = toMinutes(s.quietTo);
  return from <= to ? now >= from && now < to : now >= from || now < to;
}

export interface ShouldNotifyContext {
  at: Date;
  inFocusSession: boolean;
  onLeaveDay: boolean;
}

/** Final gate before any notification is shown. */
export function shouldNotify(s: NotificationSettings, ctx: ShouldNotifyContext): boolean {
  if (!s.enabled) return false;
  if (ctx.onLeaveDay) return false; // leave days pause reminders; nothing counts as missed
  if (isQuiet(ctx.at, s)) return false;
  if (s.holdDuringFocus && ctx.inFocusSession) return false;
  return true;
}
