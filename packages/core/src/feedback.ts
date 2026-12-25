// What testers tell us: a line typed after something they did, and counts of what gets used.
// It stays on the device until the person sends it, and never holds task names, amounts or other entries.
import type { CrashNote } from './crash';
import { addDays, monthLabel } from './dates';
import { clockLabel } from './notifications';

/** Things that are counted, and asked about, once done. */
export type Activity =
  | 'task-add' | 'task' | 'skip' | 'focus' | 'daily' | 'weekly' | 'fresh' | 'expense' | 'pause'
  | 'water' | 'walk' | 'trip' | 'sleep' | 'office' | 'bill' | 'due' | 'alarm' | 'work';

export const REPORT_DAYS = 7;
/** Counts older than this are dropped. What people typed is kept longer. */
const KEEP_DAYS = 30;
const KEEP_NOTES = 500;

/** Reads after "While", as in "While adding an expense". */
export const DOING: Record<Activity, string> = {
  'task-add': 'adding a task', task: 'finishing a task', skip: 'skipping a task', focus: 'using Focus', daily: 'doing Daily Reset',
  weekly: 'doing Weekly Reset', fresh: 'using Fresh Start', expense: 'adding an expense', pause: 'pausing a purchase', water: 'adding water',
  walk: 'logging a walk', trip: 'logging a trip', sleep: 'logging sleep', office: 'marking office time', bill: 'paying a bill',
  due: 'saving a bill or date', alarm: 'saving an alarm', work: 'tracking work time',
};

const PART: Record<string, string> = {
  home: 'Home', today: 'Day', health: 'Health', insights: 'Insights', tasks: 'Tasks', work: 'Work', focus: 'Focus', money: 'Money',
  water: 'Water', sleep: 'Sleep', walk: 'Walking', travel: 'Travel', due: 'Bills and dates', alerts: 'Alerts', settings: 'Settings',
};

export interface FeedbackNote {
  at: string;
  day: string;
  /** What they had just done. */
  activity: Activity;
  text: string;
}

export interface FeedbackState {
  /** Whether to ask after things are done. Counting goes on either way. */
  ask: boolean;
  notes: FeedbackNote[];
  /** Per day, counts such as 'open:money' and 'done:expense'. */
  days: Record<string, Record<string, number>>;
  /** The day to offer sending, or null until there is something to count. */
  remindOn: string | null;
}

export const mergeFeedback = (saved: Partial<FeedbackState> | null | undefined): FeedbackState => ({
  ask: true, notes: [], days: {}, remindOn: null, ...(saved ?? {}),
});

export function countUse(s: FeedbackState, key: `open:${string}` | `done:${Activity}`, day: string): FeedbackState {
  const from = addDays(day, -KEEP_DAYS);
  const days = Object.fromEntries(Object.entries(s.days).filter(([d]) => d > from));
  days[day] = { ...days[day], [key]: (days[day]?.[key] ?? 0) + 1 };
  return { ...s, days, remindOn: s.remindOn ?? addDays(day, REPORT_DAYS) };
}

/** Keeps what was typed, with what the person was doing. Nothing typed, nothing kept. */
export function addNote(s: FeedbackState, activity: Activity, text: string, day: string, now: Date): FeedbackState {
  const said = text.trim().slice(0, 500);
  if (!said) return s;
  return { ...s, notes: [...s.notes, { at: now.toISOString(), day, activity, text: said }].slice(-KEEP_NOTES) };
}

export const sendDue = (s: FeedbackState, day: string): boolean => s.remindOn !== null && day >= s.remindOn;

export const remindIn = (s: FeedbackState, day: string, days: number): FeedbackState => ({ ...s, remindOn: addDays(day, days) });

export interface ReportMeta {
  /** App version. */
  app: string;
  /** Phone or computer. */
  device: string;
  /** The parts this person has switched on, so unused ones can be named. */
  parts: string[];
  message: string;
  /** Errors the app noted. */
  problems?: CrashNote[];
}

const short = (day: string) => `${Number(day.slice(8))} ${monthLabel(day.slice(0, 7)).slice(0, 3)}`;

const problemLine = (c: CrashNote) => `- ${c.message} (${[
  PART[c.screen] ?? c.screen, `${short(c.day)}, ${clockLabel(c.at)}`,
  ...(c.count > 1 ? [`${c.count} times`] : []), ...(c.closed ? ['the app closed'] : []),
].join(' · ')})`;

const problemsSince = (list: CrashNote[], day: string) => list.filter((c) => c.day > addDays(day, -KEEP_DAYS)).map(problemLine);

/** Just the errors, for when a screen will not open and the full feedback cannot be reached. */
export const problemReport = (list: CrashNote[], day: string, meta: Pick<ReportMeta, 'app' | 'device'>): string =>
  [`RE:SET problem · ${short(day)}`, `App ${meta.app} · ${meta.device}`, '', ...problemsSince(list, day)].join('\n');

/** The last week's use and the last month's comments and errors as plain text, exactly what gets sent. */
export function feedbackReport(s: FeedbackState, day: string, meta: ReportMeta): string {
  const from = addDays(day, 1 - REPORT_DAYS);
  const totals: Record<string, number> = {};
  for (const [d, counts] of Object.entries(s.days)) {
    if (d < from || d > day) continue;
    for (const [k, n] of Object.entries(counts)) totals[k] = (totals[k] ?? 0) + n;
  }
  const most = (prefix: string) => Object.entries(totals).filter(([k]) => k.startsWith(prefix))
    .map(([k, n]) => [k.slice(prefix.length), n] as const).sort((a, b) => b[1] - a[1]);

  const lines = [`RE:SET feedback · ${short(from)} to ${short(day)}`, `App ${meta.app} · ${meta.device}`];
  const section = (title: string, body: string[]) => { if (body.length) lines.push('', title, ...body); };

  section('Message', meta.message.trim() ? [meta.message.trim()] : []);
  section('What was said', s.notes.filter((n) => n.day > addDays(day, -KEEP_DAYS))
    .map((n) => `- While ${DOING[n.activity]} (${short(n.day)}, ${clockLabel(n.at)}): ${n.text}`));
  section('Problems the app noticed', problemsSince(meta.problems ?? [], day));
  section('Done this week', most('done:').map(([k, n]) => {
    const doing = DOING[k as Activity] ?? k;
    return `- ${doing.charAt(0).toUpperCase()}${doing.slice(1)}: ${n}`;
  }));
  section('Opened this week', most('open:').map(([k, n]) => `- ${PART[k] ?? k}: ${n}`));
  const unused = meta.parts.filter((p) => !totals[`open:${p}`]).map((p) => PART[p] ?? p);
  section('Not opened', unused.length ? [unused.join(', ')] : []);
  return lines.join('\n');
}
