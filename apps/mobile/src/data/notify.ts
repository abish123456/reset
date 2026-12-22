import type { PlannedNotification } from '@reset/core';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/** Phones: the system schedules the notifications, so they arrive even when the app is closed. */
export type Permission = 'granted' | 'denied' | 'undetermined' | 'unsupported';
export type NotifAction = 'done' | 'snooze' | 'skip' | 'open';
export interface NotifResponse {
  id: string; // notification id, to ignore a response we already handled
  action: NotifAction;
  taskId: string | null;
}

export const canScheduleOnDevice = true;

const CHANNEL = 'reminders';
const CATEGORY = 'ladder';
const ACTIONS: Record<string, NotifAction> = { done: 'done', snooze: 'snooze', skip: 'skip', [Notifications.DEFAULT_ACTION_IDENTIFIER]: 'open' };

let ready: Promise<void> | null = null;
/** One-time setup: how to show a notification while the app is open, the Android channel and the action buttons. */
function setup(): Promise<void> {
  ready ??= (async () => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT });
    }
    await Notifications.setNotificationCategoryAsync(CATEGORY, [
      { identifier: 'done', buttonTitle: 'Done', options: { opensAppToForeground: true } },
      { identifier: 'snooze', buttonTitle: 'Snooze 10', options: { opensAppToForeground: true } },
      { identifier: 'skip', buttonTitle: 'Skip', options: { opensAppToForeground: true } },
    ]);
  })();
  return ready;
}

export async function getPermission(): Promise<Permission> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

/** Shows the system permission prompt if it has not been answered yet. */
export async function requestPermission(): Promise<Permission> {
  await setup();
  const now = await getPermission();
  if (now !== 'undetermined') return now;
  const r = await Notifications.requestPermissionsAsync();
  return r.granted ? 'granted' : r.canAskAgain ? 'undetermined' : 'denied';
}

/** Replace everything the system has scheduled with exactly this plan. */
export async function applyPlan(plan: PlannedNotification[]): Promise<void> {
  await setup();
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const p of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: p.key,
      content: {
        title: p.title,
        body: p.body,
        data: { taskId: p.taskId, kind: p.kind },
        categoryIdentifier: p.kind === 'follow-up' || p.kind === 'last-nudge' ? CATEGORY : undefined,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(p.at), channelId: CHANNEL },
    });
  }
}

/** A notification in a few seconds, to check it all works on this phone. Returns false if it could not be scheduled. */
export async function sendTest(): Promise<boolean> {
  const p = await requestPermission();
  if (p !== 'granted') return false;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'RE:SET test', body: 'This is how a reminder looks. Nothing to do.', data: { taskId: null, kind: 'test' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: CHANNEL },
  });
  return true;
}

function toResponse(r: Notifications.NotificationResponse): NotifResponse {
  const data = r.notification.request.content.data as { taskId?: string | null } | undefined;
  return { id: `${r.notification.request.identifier}:${r.actionIdentifier}`, action: ACTIONS[r.actionIdentifier] ?? 'open', taskId: data?.taskId ?? null };
}

/** Taps on a notification or one of its buttons, including the one that launched the app. */
export function onResponse(handler: (r: NotifResponse) => void): () => void {
  void setup();
  const last = Notifications.getLastNotificationResponse();
  if (last) handler(toResponse(last));
  const sub = Notifications.addNotificationResponseReceivedListener((r) => handler(toResponse(r)));
  return () => sub.remove();
}
