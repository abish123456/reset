// What the app notes when something goes wrong in it, so a tester's feedback can say what happened.
// Kept on the device until the person sends it, and cleaned of anything they may have typed.
import { addDays } from './dates';

const KEEP_DAYS = 30;
const KEEP = 20;
const LENGTH = 200;

export interface CrashNote {
  at: string;
  day: string;
  message: string;
  /** The screen that was open, or 'start' before any was. */
  screen: string;
  /** The app shut down because of it. */
  closed: boolean;
  /** How many times the same thing has happened on that screen. */
  count: number;
}

/** The first line of an error, without quoted text, web addresses, email addresses or long numbers. */
export function cleanError(error: unknown): string {
  const e = error as { name?: unknown; message?: unknown } | null | undefined;
  const name = typeof e?.name === 'string' && e.name !== 'Error' ? e.name : '';
  const said = typeof error === 'string' ? error : typeof e?.message === 'string' ? e.message : '';
  const line = (said.split('\n')[0] ?? '')
    .replace(/https?:\/\/\S+/g, '(address)')
    .replace(/\S+@\S+\.\w+/g, '(email)')
    // A quote right after a letter is an apostrophe, as in "can't".
    .replace(/(^|[^A-Za-z])(['"`])(.*?)\2(?![A-Za-z])/g, (all, lead: string, _q, inside: string, at: number, whole: string) => {
      // The name of a part of the program, as in "property 'title' of undefined", is the useful bit.
      const codeName = /property $/i.test(whole.slice(0, at + lead.length)) && /^[A-Za-z_$][\w$]*$/.test(inside);
      return codeName ? all : `${lead}"…"`;
    })
    .replace(/\d{4,}/g, '#')
    .trim();
  return [name, line].filter(Boolean).join(': ').slice(0, LENGTH) || 'Unknown problem';
}

/** Adds one, counting a repeat instead of listing it again. */
export function addCrash(
  list: CrashNote[], crash: Pick<CrashNote, 'message' | 'screen' | 'closed'>, day: string, now: Date,
): CrashNote[] {
  const from = addDays(day, -KEEP_DAYS);
  const kept = list.filter((c) => c.day > from);
  const same = kept.find((c) => c.message === crash.message && c.screen === crash.screen);
  const next: CrashNote = {
    ...crash, day, at: now.toISOString(), closed: crash.closed || !!same?.closed, count: (same?.count ?? 0) + 1,
  };
  return [...kept.filter((c) => c !== same), next].slice(-KEEP);
}
