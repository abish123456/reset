// Imported for what it does: notes errors that no part of the app caught. Import it before the app.
import { Platform } from 'react-native';
import { noteCrash } from './crashes';

type Handler = (error: unknown, isFatal?: boolean) => void;
const host = globalThis as unknown as {
  ErrorUtils?: { getGlobalHandler(): Handler; setGlobalHandler(handler: Handler): void };
  HermesInternal?: { enablePromiseRejectionTracker?(options: { allRejections: boolean; onUnhandled(id: number, error: unknown): void }): void };
};

if (Platform.OS === 'web') {
  if (typeof window !== 'undefined') {
    window.addEventListener('error', (e) => noteCrash(e.error ?? e.message));
    window.addEventListener('unhandledrejection', (e) => noteCrash(e.reason));
  }
} else {
  const previous = host.ErrorUtils?.getGlobalHandler();
  host.ErrorUtils?.setGlobalHandler((error, isFatal) => {
    noteCrash(error, !!isFatal);
    previous?.(error, isFatal);
  });
  // Something that failed in the background, such as a save. A test build already shows these on screen.
  if (!__DEV__) host.HermesInternal?.enablePromiseRejectionTracker?.({ allRejections: true, onUnhandled: (_id, error) => noteCrash(error) });
}
