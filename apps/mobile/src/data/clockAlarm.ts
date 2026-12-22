import * as IntentLauncher from 'expo-intent-launcher';
import { Platform } from 'react-native';

/** The phone's own clock app can ring properly, so it is offered for waking up until RE:SET has a ringing screen. */
export const canUseClockApp = Platform.OS === 'android';

/** Opens the clock app with an alarm filled in. Returns false if the phone would not open it. */
export async function setClockAlarm(time: string, label: string): Promise<boolean> {
  const [hour, minute] = time.split(':').map(Number);
  try {
    await IntentLauncher.startActivityAsync('android.intent.action.SET_ALARM', {
      extra: { 'android.intent.extra.alarm.HOUR': hour ?? 7, 'android.intent.extra.alarm.MINUTES': minute ?? 0, 'android.intent.extra.alarm.MESSAGE': label },
    });
    return true;
  } catch {
    return false;
  }
}
