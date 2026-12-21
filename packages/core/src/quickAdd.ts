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
  text: string;
  expense: ParsedExpense | null;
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

/** Decide what a single line of quick-add text is. The user can always override the guess. */
export function parseQuickAdd(input: string, forced?: QuickAddKind): QuickAddResult {
  const text = input.trim();
  const expense = parseExpense(text);
  const kind: QuickAddKind =
    forced ?? (expense ? 'expense' : /^(drank|water|glass)/i.test(text) ? 'water' : text ? 'task' : 'expense');
  return { kind, text, expense };
}
