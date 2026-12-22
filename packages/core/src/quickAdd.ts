import type { RepeatChoice } from './repeat';
import { addDays, weekdayOf } from './dates';
import type { ExpenseCategory, PayMethod } from './types';

export type QuickAddKind = 'expense' | 'task' | 'water' | 'activity' | 'reading' | 'note';

export interface ParsedExpense {
  title: string;
  amount: number;
  pay: PayMethod;
  category: ExpenseCategory;
}

export interface QuickAddResult {
  kind: QuickAddKind;
  /** The text as typed, trimmed. */
  text: string;
  expense: ParsedExpense | null;
  /** Task title with the date and time words taken out ("call mom tomorrow" -> "Call mom"). */
  title: string;
  /** Set only when a `today` was given and the text names a day. */
  dueDate: string | null;
  /** "Today", "Tomorrow" or "Fri 25 Dec", for the preview chip. */
  dueLabel: string | null;
  estimateMin: number | null;
  /** "every day", "weekdays", "every friday" at the end of the text. */
  repeat: RepeatChoice | null;
  /** Glasses of water named in the text ("2 glasses"), otherwise 1. */
  glasses: number;
  /** An amount named in the text ("500 ml", "1 litre"), otherwise null. */
  ml: number | null;
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Today", "Tomorrow", otherwise "Fri 25 Dec". */
export function dayLabel(day: string, today: string): string {
  if (day === today) return 'Today';
  if (day === addDays(today, 1)) return 'Tomorrow';
  const [, m, d] = day.split('-').map(Number) as [number, number, number];
  return `${DAY_NAMES[weekdayOf(day)]} ${d} ${MONTHS[m - 1]}`;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A trailing "20 min" or "1 hour". */
const EST = /\s+(\d+(?:\.\d+)?)\s*(min|mins|minute|minutes|h|hr|hrs|hour|hours)$/i;
const REPEAT = /\s+(daily|every ?day|weekdays|every\s+weekday|weekly|every\s+week|every\s+(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday))$/i;
/** A trailing day word, with an optional "by", "on" or "for" before it. */
const WHEN = /(?:\s+(by|on|for))?\s+(today|tonight|tomorrow|tmrw|sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:rs|rsday)?|fri(?:day)?|sat(?:urday)?|in\s+(\d{1,2})\s+days?)$/i;
/** Short weekday words ("sun", "sat", "wed") are real words too, so they only count after by, on or for. */

/**
 * Pull a day and a time estimate off the END of a task line: "call mom tomorrow", "write report friday 90 min".
 * A weekday means its next occurrence, never today. Nothing is removed if it would leave no title.
 */
export function parseTaskDetails(text: string, today?: string): { title: string; dueDate: string | null; estimateMin: number | null; repeat: RepeatChoice | null } {
  let rest = text.trim();
  let estimateMin: number | null = null;
  let dueDate: string | null = null;
  let repeat: RepeatChoice | null = null;

  // "daily", "every day", "weekdays", "every week", "every friday". Taken off before and after the time estimate.
  const takeRepeat = () => {
    if (!today || repeat) return;
    const m = rest.match(REPEAT);
    if (!m || !rest.slice(0, m.index).trim()) return;
    const w = m[1]!.toLowerCase().replace(/\s+/g, ' ');
    if (w === 'daily' || w === 'every day' || w === 'everyday') repeat = 'daily';
    else if (w.includes('weekday')) repeat = 'weekdays';
    else {
      repeat = 'weekly';
      const target = WEEKDAYS.indexOf(w.replace('every ', ''));
      if (target >= 0) dueDate = addDays(today, (target - weekdayOf(today) + 7) % 7);
    }
    rest = rest.slice(0, m.index).trim();
  };
  takeRepeat();

  const est = rest.match(EST);
  if (est && rest.slice(0, est.index).trim()) {
    const n = Number(est[1]);
    estimateMin = Math.max(1, Math.round(/^h/i.test(est[2]!) ? n * 60 : n));
    rest = rest.slice(0, est.index).trim();
  }
  takeRepeat();
  if (today && !dueDate) {
    const when = rest.match(WHEN);
    const w = when?.[2]?.toLowerCase() ?? '';
    const shortDay = /^(sun|mon|tue|tues|wed|thu|thurs|fri|sat)$/.test(w) && !when![1];
    if (when && !shortDay && rest.slice(0, when.index).trim()) {
      if (w === 'today' || w === 'tonight') dueDate = today;
      else if (w === 'tomorrow' || w === 'tmrw') dueDate = addDays(today, 1);
      else if (when[3]) dueDate = addDays(today, Number(when[3]));
      else {
        const target = WEEKDAYS.findIndex((d) => d.startsWith(w.slice(0, 3)));
        const ahead = ((target - weekdayOf(today) + 7) % 7) || 7;
        dueDate = addDays(today, ahead);
      }
      rest = rest.slice(0, when.index).trim();
    }
  }
  return { title: cap(rest), dueDate, estimateMin, repeat };
}

const FOOD = /\b(chai|tea|coffee|lunch|dinner|snack|biryani|juice)\b/;
const TRANSPORT = /\b(auto|uber|ola|bus|metro|cab|fuel)\b/;
const GROCERY = /\b(grocer\w*|veg\w*|milk|fruit\w*)\b/;

const PAY: Record<string, PayMethod> = { cash: 'Cash', upi: 'UPI', card: 'Card' };

/** "chai 20", "auto 150 cash", "lunch 240 upi" -> an expense. Returns null if it does not look like one. */
export function parseExpense(input: string): ParsedExpense | null {
  const m = input.trim().match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*(cash|upi|card)?$/i);
  if (!m) return null;
  const title = m[1]!.trim();
  const lower = title.toLowerCase();
  const category: ExpenseCategory = FOOD.test(lower)
    ? 'Food and drink'
    : TRANSPORT.test(lower)
      ? 'Transport'
      : GROCERY.test(lower)
        ? 'Groceries'
        : 'Other';
  return {
    title: title.charAt(0).toUpperCase() + title.slice(1),
    amount: Number(m[2]),
    pay: m[3] ? PAY[m[3].toLowerCase()]! : 'Cash',
    category,
  };
}

/**
 * Decide what a single line of quick-add text is. The user can always override the guess.
 * Pass `today` to have "tomorrow", "friday" and similar turned into a due date.
 */
export function parseQuickAdd(input: string, forced?: QuickAddKind, today?: string): QuickAddResult {
  const text = input.trim();
  const expense = parseExpense(text);
  const details = parseTaskDetails(text, today);
  const kind: QuickAddKind =
    forced ?? (expense ? 'expense' : /^(drank|water|glass|\d+\s*glass|\d+\s*ml\b)/i.test(text) && !details.repeat ? 'water' : text ? 'task' : 'expense');
  const g = text.match(/(\d+)\s*glass/i);
  const amount = text.match(/(\d+(?:\.\d+)?)\s*(ml|l|litres?|liters?)\b/i);
  const ml = amount ? Math.min(2000, Math.round(Number(amount[1]) * (amount[2]!.toLowerCase() === 'ml' ? 1 : 1000))) || null : null;
  return {
    kind, text, expense,
    title: details.title,
    dueDate: details.dueDate,
    dueLabel: details.dueDate && today ? dayLabel(details.dueDate, today) : null,
    estimateMin: details.estimateMin,
    repeat: details.repeat,
    glasses: g ? Math.min(8, Math.max(1, Number(g[1]))) : 1,
    ml,
  };
}
