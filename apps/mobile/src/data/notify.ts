import { answeredId, confirmLabel, type Answer, type NotifKind, type PlannedNotification } from '@reset/core';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/** Phones: the system schedules the notifications, so they arrive even when the app is closed. */
export type Permission = 'granted' | 'denied' | 'undetermined' | 'unsupported';
export interface NotifResponse {
  /** To ignore a response already handled. */
  id: string;
  /** One of the three buttons, or "open" for a tap on the notification itself. */
  action: Answer | 'open';
  /** The reminder that was answered. */
  item: PlannedNotification;
}

export const canScheduleOnDevice = true;

// A channel's importance and sound cannot be changed once it exists, so a different one needs a new name.
const CHANNEL = 'reminders-popup';
const ALARM_CHANNEL = 'alarms';
const isAlarm = (kind: NotifKind) => kind === 'alarm' || kind === 'wake';

/** The kinds that get Confirm, Snooze and Skip buttons. */
const BUTTONS: NotifKind[] = ['reminder', 'follow-up', 'last-nudge', 'water', 'bedtime', 'wake', 'alarm', 'office-in', 'office-out'];

let ready: Promise<void> | null = null;
/** One-time setup: how to show a notification while the app is open, the Android channels and the buttons. */
function setup(): Promise<void> {
  ready ??= (async () => {
    Notifications.setNotificationHandler({
      handleNotification: async (n) => ({
        shouldShowBanner: true, shouldShowList: true, shouldSetBadge: false,
        shouldPlaySound: isAlarm((n.request.content.data as { kind?: NotifKind } | undefined)?.kind ?? 'test'),
      }),
    });
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: Notifications.AndroidImportance.HIGH });
      await Notifications.setNotificationChannelAsync(ALARM_CHANNEL, {
        name: 'Alarms', importance: Notifications.AndroidImportance.MAX, sound: 'default', vibrationPattern: [0, 800, 400, 800, 400, 800],
        // Uses the alarm volume, not the notification volume.
        audioAttributes: { usage: Notifications.AndroidAudioUsage.ALARM, contentType: Notifications.AndroidAudioContentType.SONIFICATION },
      });
      await Notifications.deleteNotificationChannelAsync('reminders');
    }
    for (const kind of BUTTONS) {
      await Notifications.setNotificationCategoryAsync(kind, [
        { identifier: 'confirm', buttonTitle: confirmLabel(kind)!, options: { opensAppToForeground: true } },
        { identifier: 'snooze', buttonTitle: 'Snooze', options: { opensAppToForeground: true } },
        { identifier: 'skip', buttonTitle: 'Skip', options: { opensAppToForeground: true } },
      ]);
    }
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
        // Carried along so a button press knows exactly what it answers.
        data: { ...p },
        categoryIdentifier: BUTTONS.includes(p.kind) ? p.kind : undefined,
        ...(isAlarm(p.kind) ? { sound: 'default' as const } : {}),
      },
      // Delivered like an alarm clock, so the phone's battery saver does not hold it back.
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(p.at), channelId: isAlarm(p.kind) ? ALARM_CHANNEL : CHANNEL, delivery: 'alarmClock' },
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
  const data = (r.notification.request.content.data ?? {}) as Partial<PlannedNotification>;
  const item: PlannedNotification = {
    key: data.key ?? r.notification.request.identifier, at: data.at ?? new Date().toISOString(), kind: data.kind ?? 'test',
    title: data.title ?? '', body: data.body ?? '', taskId: data.taskId ?? null, ...(data.snoozeMin ? { snoozeMin: data.snoozeMin } : {}),
  };
  const action = r.actionIdentifier === 'confirm' || r.actionIdentifier === 'snooze' || r.actionIdentifier === 'skip' ? r.actionIdentifier : 'open';
  return { id: `${answeredId(item)}:${r.actionIdentifier}`, action, item };
}

/** Taps on a notification or one of its buttons, including the one that launched the app. */
export function onResponse(handler: (r: NotifResponse) => void): () => void {
  void setup();
  const handle = (r: Notifications.NotificationResponse) => {
    handler(toResponse(r));
    // A button press answers the reminder, so take it off the screen.
    if (r.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) void Notifications.dismissNotificationAsync(r.notification.request.identifier).catch(() => {});
    // Cleared once handled, so opening the app again later does not count the same drink twice.
    Notifications.clearLastNotificationResponse();
  };
  const last = Notifications.getLastNotificationResponse();
  if (last) handle(last);
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
