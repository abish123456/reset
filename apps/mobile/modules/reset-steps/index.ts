import { NativeModule, requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

declare class ResetSteps extends NativeModule {
  /** Whether this phone can count steps for the app (Android 14 and later). */
  isAvailable(): boolean;
  hasPermission(): boolean;
  requestPermission(): Promise<boolean>;
  /** Steps counted between two times, in milliseconds. */
  stepsBetween(start: number, end: number): Promise<number>;
}

/** Step counts from Health Connect. Android only, and missing in builds made without it. */
export default Platform.OS === 'android' ? requireOptionalNativeModule<ResetSteps>('ResetSteps') : null;
