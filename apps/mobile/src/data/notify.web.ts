import type { Answer, PlannedNotification } from '@reset/core';

/**
 * A browser cannot remind you once its tab is closed, so there reminders only show up in the in-app inbox.
 * The computer app stays in the tray, so it shows them itself while it runs. Phones use notify.ts.
 */
export type Permission = 'granted' | 'denied' | 'undetermined' | 'unsupported';
export interface NotifResponse {
  id: string;
  action: Answer | 'open';
  item: PlannedNotification;
  at?: string;
  minutes?: number;
  quiet?: boolean;
}

/** True inside the computer app. */
export const onComputer = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
export const canScheduleOnDevice = onComputer;
export const canRing = false;
export const canFillScreen = (): boolean => true;
export const openFullScreenSettings = (): void => {};

const asPermission = (p: NotificationPermission): Permission => (p === 'default' ? 'undetermined' : p);
/** Windows shows no question for this, so asking is also how to find out. */
export async function getPermission(): Promise<Permission> {
  return onComputer ? asPermission(await Notification.requestPermission()) : 'unsupported';
}
export const requestPermission = getPermission;

/** A reminder older than this is left to the inbox, for when the computer was asleep. */
const LATE_MS = 60 * 60_000;
let pending: PlannedNotification[] = [];
let silent = false;
const shown = new Set<string>();
let timer: ReturnType<typeof setInterval> | null = null;

function showDue() {
  const now = Date.now();
  for (const p of pending) {
    const at = Date.parse(p.at);
    const id = `${p.key}@${p.at}`;
    if (at > now || shown.has(id)) continue;
    shown.add(id);
    if (now - at < LATE_MS) new Notification(p.title, { body: p.body, silent });
  }
}

export async function applyPlan(plan: PlannedNotification[], _snoozeMin: number, sound: boolean): Promise<void> {
  if (!onComputer) return;
  silent = !sound;
  showDue(); // the ones whose time came since the last look, which the new plan no longer holds
  pending = plan;
  timer ??= setInterval(showDue, 15_000);
}

export async function sendTest(sound: boolean): Promise<boolean> {
  if ((await getPermission()) !== 'granted') return false;
  new Notification('RE:SET test', { body: 'This is how a reminder looks. Nothing to do.', silent: !sound });
  return true;
}
export function onResponse(_handler: (r: NotifResponse) => void | Promise<void>): () => void {
  return () => {};
}
