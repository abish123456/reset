const KEY = 'reset.problems';

/** The computer app and browsers. */
export const readCrashFile = (): string | null => globalThis.localStorage?.getItem(KEY) ?? null;

export const writeCrashFile = (text: string): void => { globalThis.localStorage?.setItem(KEY, text); };
