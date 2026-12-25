import { NativeModule, requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

declare class ResetGeo extends NativeModule {
  /** Watches these places, given as JSON. An empty list stops watching. */
  watch(json: string): Promise<void>;
  /** Places left and reached since last cleared, as JSON. */
  getEvents(): string;
  dropEvents(before: number): void;
  getTrack(): string | null;
  setTrack(json: string | null): void;
}

/** Watching saved places. Android only, and missing in builds made without it. */
export default Platform.OS === 'android' ? requireOptionalNativeModule<ResetGeo>('ResetGeo') : null;
