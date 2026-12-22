import type { Answer, PlannedNotification } from '@reset/core';

/**
 * Browsers cannot schedule notifications for a closed app, so on the web reminders only
 * show up in the in-app inbox. Phones use notify.ts.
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

export const canScheduleOnDevice = false;
export const canRing = false;
export const canFillScreen = (): boolean => true;
export const openFullScreenSettings = (): void => {};

export async function getPermission(): Promise<Permission> {
  return 'unsupported';
}
export async function requestPermission(): Promise<Permission> {
  return 'unsupported';
}
export async function applyPlan(_plan: PlannedNotification[], _snoozeMin: number): Promise<void> {}
export async function sendTest(): Promise<boolean> {
  return false;
}
export function onResponse(_handler: (r: NotifResponse) => void | Promise<void>): () => void {
  return () => {};
}
