import { localDay } from './dates';
import { repeatLabel } from './repeat';
import type { Expense, FocusSession, ParkedThought, Project, PurchasePause, SkipRecord, Task } from './types';
import { allEntries } from './work';

/** Everything the app stores, in one place, as the repo lists it. */
export interface AllData {
  tasks: Task[];
  skips: SkipRecord[];
  focus: FocusSession[];
  thoughts: ParkedThought[];
  expenses: Expense[];
  pauses: PurchasePause[];
  settings: Record<string, unknown>;
}

export const BACKUP_VERSION = 1;
/** Settings that are rebuilt by the app or only describe something running right now, so they are not worth keeping. */
const NOT_BACKED_UP = new Set(['notif.plan', 'focus.active', 'work.run']);

export interface Backup {
  app: 'RE:SET';
  backupVersion: number;
  exportedAt: string;
  counts: Record<'tasks' | 'skips' | 'focusSessions' | 'parkedThoughts' | 'expenses' | 'purchasePauses', number>;
  tasks: Task[];
  skips: SkipRecord[];
  focusSessions: FocusSession[];
  parkedThoughts: ParkedThought[];
  expenses: Expense[];
  purchasePauses: PurchasePause[];
  /** Day records, water, limits, notification choices, weekly picks and so on, by key. */
  settings: Record<string, unknown>;
}

export function buildBackup(data: AllData, now: Date): Backup {
  const settings = Object.fromEntries(Object.entries(data.settings).filter(([k]) => !k.startsWith('sync.') && !NOT_BACKED_UP.has(k)));
  return {
    app: 'RE:SET',
    backupVersion: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    counts: {
      tasks: data.tasks.length, skips: data.skips.length, focusSessions: data.focus.length,
      parkedThoughts: data.thoughts.length, expenses: data.expenses.length, purchasePauses: data.pauses.length,
    },
    tasks: data.tasks, skips: data.skips, focusSessions: data.focus, parkedThoughts: data.thoughts,
    expenses: data.expenses, purchasePauses: data.pauses, settings,
  };
}

export const backupJson = (b: Backup) => JSON.stringify(b, null, 2);

// ---------- CSV ----------
/**
 * One CSV cell. Quotes anything with a comma, quote or line break. Text that starts with = + - @ would be run as a
 * formula by Excel or Sheets, so it gets a leading apostrophe. Numbers are written as they are.
 */
export function csvCell(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  const text = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

type Cell = string | number | boolean | null | undefined;
export function toCsv(header: string[], rows: Cell[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export type CsvKind = 'tasks' | 'expenses' | 'focus' | 'skips' | 'time';
export const CSV_KINDS: Array<{ kind: CsvKind; label: string; hint: string }> = [
  { kind: 'tasks', label: 'Tasks', hint: 'Title, due date, status, time worked' },
  { kind: 'expenses', label: 'Expenses', hint: 'Date, amount, category, payment method' },
  { kind: 'focus', label: 'Focus sessions', hint: 'Start, minutes, task' },
  { kind: 'time', label: 'Work time', hint: 'Date, task, project, minutes' },
  { kind: 'skips', label: 'Skipped and missed', hint: 'When, task, what got in the way' },
];

export function buildCsv(kind: CsvKind, data: AllData): string {
  switch (kind) {
    case 'tasks':
      return toCsv(
        ['title', 'status', 'due_date', 'start_time', 'estimate_min', 'worked_min', 'big_3', 'essential', 'parked', 'missed', 'done_smallest_version', 'created_at', 'completed_at', 'repeats'],
        data.tasks.map((t) => [t.title, t.status, t.dueDate, t.startTime, t.estimateMin, Math.round(t.workedSec / 60), t.big, t.essential, t.parked, t.missed, t.doneMinimum, t.createdAt, t.completedAt, t.repeat ? repeatLabel(t.repeat) : '']),
      );
    case 'expenses':
      return toCsv(
        ['date', 'title', 'amount_inr', 'category', 'paid_with'],
        [...data.expenses].sort((a, b) => a.day.localeCompare(b.day) || a.createdAt.localeCompare(b.createdAt)).map((e) => [e.day, e.title, e.amount, e.category, e.pay]),
      );
    case 'focus':
      return toCsv(
        ['date', 'started_at', 'minutes', 'title'],
        data.focus.map((f) => [localDay(new Date(f.startedAt)), f.startedAt, f.minutes, f.title]),
      );
    case 'time': {
      const tasks = new Map(data.tasks.map((t) => [t.id, t]));
      const projects = new Map(((data.settings['work.projects'] as Project[] | undefined) ?? []).map((p) => [p.id, p.name]));
      return toCsv(
        ['date', 'started_at', 'minutes', 'task', 'project'],
        allEntries(data.settings).map((e) => {
          const task = tasks.get(e.taskId);
          const project = task ? task.projectId : e.projectId;
          return [localDay(new Date(e.startedAt)), e.startedAt, Math.round(e.seconds / 60), task?.title ?? e.title, project ? projects.get(project) ?? '' : ''];
        }),
      );
    }
    case 'skips': {
      const title = new Map(data.tasks.map((t) => [t.id, t.title]));
      return toCsv(
        ['date', 'at', 'task', 'reason'],
        data.skips.map((s) => [localDay(new Date(s.createdAt)), s.createdAt, s.taskId ? title.get(s.taskId) ?? '' : '', s.reason]),
      );
    }
  }
}

export const backupFilename = (now: Date) => `reset-backup-${localDay(now)}.json`;
export const csvFilename = (kind: CsvKind, now: Date) => `reset-${kind}-${localDay(now)}.csv`;
