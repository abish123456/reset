import type { PlannedNotification } from '@reset/core';

/**
 * Browsers cannot schedule notifications for a closed app, so on the web reminders only
 * show up in the in-app inbox. Phones use notify.ts.
 */
export type Permission = 'granted' | 'denied' | 'undetermined' | 'unsupported';
export type NotifAction = 'done' | 'snooze' | 'skip' | 'open';
export interface NotifResponse {
  id: string;
  action: NotifAction;
  taskId: string | null;
}

export const canScheduleOnDevice = false;

export async function getPermission(): Promise<Permission> {
  return 'unsupported';
}
export async function requestPermission(): Promise<Permission> {
  return 'unsupported';
}
export async function applyPlan(_plan: PlannedNotification[]): Promise<void> {}
export async function sendTest(): Promise<boolean> {
  return false;
}
export function onResponse(_handler: (r: NotifResponse) => void): () => void {
  return () => {};
}
