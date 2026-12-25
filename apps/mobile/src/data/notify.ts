import { answeredId, confirmLabel, notificationButtons, type Answer, type NotifKind, type PlannedNotification } from '@reset/core';
import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';
import ringer, { type RingAlarm } from '../../modules/reset-alarm';

/** Phones: the system schedules the notifications, so they arrive even when the app is closed. */
export type Permission = 'granted' | 'denied' | 'undetermined' | 'unsupported';
export interface NotifResponse {
  /** To ignore a response already handled. */
  id: string;
  /** One of the three buttons, or "open" for a tap on the notification itself. */
  action: Answer | 'open';
  /** The reminder that was answered. */
  item: PlannedNotification;
  /** Set when it was answered on the alarm screen, perhaps a while ago. */
  at?: string;
  minutes?: number;
  /** Record it without opening anything: the person was not opening the app. */
  quiet?: boolean;
}

export const canScheduleOnDevice = true;
export const onComputer = false;

/** True when alarms ring until answered. */
export const canRing = ringer !== null;
/** False when the phone will ring an alarm but not let it fill the screen. */
export const canFillScreen = (): boolean => ringer?.canUseFullScreen() ?? true;
export const openFullScreenSettings = (): void => ringer?.openFullScreenSettings();

// A channel's importance and sound cannot be changed once it exists, so a different one needs a new name.
const CHANNEL = 'reminders-popup';
const ALARM_CHANNEL = 'alarms';
const QUIET_CHANNEL = 'reminders-quiet';
const isAlarm = (kind: NotifKind) => kind === 'alarm' || kind === 'wake' || kind === 'leave';

/** The kinds that get buttons. */
const BUTTONS: NotifKind[] = ['reminder', 'follow-up', 'last-nudge', 'water', 'bedtime', 'wake', 'alarm', 'office-in', 'office-out', 'leave'];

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
      await Notifications.setNotificationChannelAsync(QUIET_CHANNEL, { name: 'Silent reminders', importance: Notifications.AndroidImportance.HIGH, sound: null, enableVibrate: false });
      await Notifications.setNotificationChannelAsync(ALARM_CHANNEL, {
        name: 'Alarms', importance: Notifications.AndroidImportance.MAX, sound: 'default', vibrationPattern: [0, 800, 400, 800, 400, 800],
        // Uses the alarm volume, not the notification volume.
        audioAttributes: { usage: Notifications.AndroidAudioUsage.ALARM, contentType: Notifications.AndroidAudioContentType.SONIFICATION },
      });
      await Notifications.deleteNotificationChannelAsync('reminders');
    }
    for (const kind of BUTTONS) {
      const title: Record<Answer, string> = { confirm: confirmLabel(kind)!, shrink: 'Shrink', snooze: 'Snooze', skip: 'Skip' };
      await Notifications.setNotificationCategoryAsync(kind, notificationButtons(kind).map((b) => ({ identifier: b, buttonTitle: title[b], options: { opensAppToForeground: true } })));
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

/** Hand alarms and the wake-up call to the ringing alarm. False if they must be plain notifications. */
async function ringAlarms(plan: PlannedNotification[], snoozeMin: number): Promise<boolean> {
  if (!ringer) return false;
  const alarms = plan.filter((p) => isAlarm(p.kind)).map((p): RingAlarm => ({
    key: p.key, at: Date.parse(p.at), title: p.title, body: p.body,
    snoozeMin: p.snoozeMin ?? snoozeMin, confirm: confirmLabel(p.kind)!, item: JSON.stringify(p),
  }));
  try {
    await ringer.setAlarms(JSON.stringify(alarms));
    return true;
  } catch {
    return false;
  }
}

/** Replace everything the system has scheduled with exactly this plan. */
export async function applyPlan(plan: PlannedNotification[], snoozeMin: number, sound: boolean): Promise<void> {
  await setup();
  await Notifications.cancelAllScheduledNotificationsAsync();
  const ringing = await ringAlarms(plan, snoozeMin);
  for (const p of plan) {
    if (ringing && isAlarm(p.kind)) continue;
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
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(p.at), channelId: isAlarm(p.kind) ? ALARM_CHANNEL : sound ? CHANNEL : QUIET_CHANNEL, delivery: 'alarmClock' },
    });
  }
}

/** A notification in a few seconds, to check it all works on this phone. Returns false if it could not be scheduled. */
export async function sendTest(sound: boolean): Promise<boolean> {
  const p = await requestPermission();
  if (p !== 'granted') return false;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'RE:SET test', body: 'This is how a reminder looks. Nothing to do.', data: { taskId: null, kind: 'test' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: sound ? CHANNEL : QUIET_CHANNEL },
  });
  return true;
}

function toResponse(r: Notifications.NotificationResponse): NotifResponse {
  const data = (r.notification.request.content.data ?? {}) as Partial<PlannedNotification>;
  const item: PlannedNotification = {
    key: data.key ?? r.notification.request.identifier, at: data.at ?? new Date().toISOString(), kind: data.kind ?? 'test',
    title: data.title ?? '', body: data.body ?? '', taskId: data.taskId ?? null, ...(data.snoozeMin ? { snoozeMin: data.snoozeMin } : {}),
  };
  const action = (['confirm', 'snooze', 'skip', 'shrink'] as const).find((a) => a === r.actionIdentifier) ?? 'open';
  return { id: `${answeredId(item)}:${r.actionIdentifier}`, action, item };
}

/** A button pressed on the alarm screen, as the ringing alarm keeps it. */
interface RingAnswer { id: string; action: Answer; minutes: number; answeredAt: string; item: PlannedNotification }

/** Pass on what was pressed on the alarm screen, now and whenever the app comes back. */
function onRingAnswers(handler: (r: NotifResponse) => void | Promise<void>): () => void {
  if (!ringer) return () => {};
  const alarm = ringer;
  let chain = Promise.resolve();
  // One at a time, and forgotten only once recorded.
  const read = () => {
    chain = chain.then(async () => {
      for (const a of JSON.parse(alarm.getAnswers()) as RingAnswer[]) {
        await handler({ id: a.id, action: a.action, item: a.item, at: a.answeredAt, minutes: a.minutes, quiet: true });
        await alarm.dropAnswers([a.id]);
      }
    }).catch(() => {});
  };
  read();
  const rang = alarm.addListener('onAnswer', read);
  const active = AppState.addEventListener('change', (s) => { if (s === 'active') read(); });
  return () => { rang.remove(); active.remove(); };
}

/** Taps on a notification or one of its buttons, including the one that launched the app. */
export function onResponse(handler: (r: NotifResponse) => void | Promise<void>): () => void {
  void setup();
  const stopRings = onRingAnswers(handler);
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
  return () => { sub.remove(); stopRings(); };
}
