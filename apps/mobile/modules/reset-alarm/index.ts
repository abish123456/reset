import { NativeModule, requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/** One alarm to ring. `item` is the app's own planned notification as JSON, handed back with the answer. */
export interface RingAlarm {
  key: string;
  at: number;
  title: string;
  body: string;
  snoozeMin: number;
  /** The words on the confirm button. */
  confirm: string;
  item: string;
}

declare class ResetAlarm extends NativeModule<{ onAnswer: () => void }> {
  canUseFullScreen(): boolean;
  openFullScreenSettings(): void;
  /** Replaces every ringing alarm with this list. */
  setAlarms(json: string): Promise<void>;
  /** Buttons pressed on the alarm screen that the app has not recorded yet, as JSON. */
  getAnswers(): string;
  dropAnswers(ids: string[]): Promise<void>;
}

/** The ringing alarm. Android only, and missing in builds made without it. */
export default Platform.OS === 'android' ? requireOptionalNativeModule<ResetAlarm>('ResetAlarm') : null;
