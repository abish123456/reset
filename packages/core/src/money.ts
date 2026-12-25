import { addDays, localDay } from './dates';
import {
  DEFAULT_MONEY_SETTINGS, type Expense, type ExpenseCategory, type Id, type MoneySettings, type PauseTag, type PayMethod, type PurchasePause,
} from './types';

export const PAUSE_HOURS = 24;
export const PAUSE_MS = PAUSE_HOURS * 3_600_000;

export function mergeMoneySettings(saved: Partial<MoneySettings> | null | undefined): MoneySettings {
  return { ...DEFAULT_MONEY_SETTINGS, ...(saved ?? {}) };
}

/** "₹1,23,456" with Indian digit grouping. Done by hand so it looks the same on every phone. */
export function inr(n: number): string {
  const v = Math.round(Math.abs(n));
  const s = String(v);
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}` : last3;
  return `${n < 0 ? '-' : ''}₹${grouped}`;
}

export function newExpense(
  input: { title: string; amount: number; category: ExpenseCategory; pay: PayMethod },
  now: Date,
  id: Id,
): Expense {
  return { id, title: input.title.trim(), amount: Math.round(input.amount * 100) / 100, category: input.category, pay: input.pay, day: localDay(now), createdAt: now.toISOString() };
}

/** Monday of the week that contains `day`. */
export function weekStart(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const dow = new Date(y!, m! - 1, d!).getDay(); // 0 = Sunday
  return addDays(day, -((dow + 6) % 7));
}

const sum = (xs: Expense[]) => Math.round(xs.reduce((n, e) => n + e.amount, 0) * 100) / 100;

export const expensesOn = (expenses: Expense[], day: string): Expense[] =>
  expenses.filter((e) => e.day === day).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** Money recorded by pressing Done on a bill. The same id each time, so two phones count it once. */
export const billExpenseId = (dueId: Id, date: string): Id => `bill-${dueId}-${date}`;

/** Your limits are for day-to-day spending: a paid bill is listed, but does not count against them. */
export const isBillExpense = (e: Pick<Expense, 'id'>): boolean => e.id.startsWith('bill-');

const everyday = (expenses: Expense[]) => expenses.filter((e) => !isBillExpense(e));

export const spentOn = (expenses: Expense[], day: string): number => sum(everyday(expenses).filter((e) => e.day === day));

/** Monday to today (or to Sunday if `day` is in a past week). */
export function spentThisWeek(expenses: Expense[], day: string): number {
  const start = weekStart(day);
  const end = addDays(start, 6);
  return sum(everyday(expenses).filter((e) => e.day >= start && e.day <= end));
}

/** Bills paid in the week that contains `day`. */
export function billsThisWeek(expenses: Expense[], day: string): number {
  const start = weekStart(day);
  const end = addDays(start, 6);
  return sum(expenses.filter((e) => isBillExpense(e) && e.day >= start && e.day <= end));
}

export function byCategory(expenses: Expense[], day: string): Array<{ category: ExpenseCategory; total: number }> {
  const totals = new Map<ExpenseCategory, number>();
  for (const e of expenses.filter((x) => x.day === day)) totals.set(e.category, (totals.get(e.category) ?? 0) + e.amount);
  return [...totals.entries()].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total);
}

export interface LimitState {
  pct: number; // 0 to 100 for the bar, capped
  rawPct: number;
  tone: 'ok' | 'warn';
}
/** Warm colour from 85% on. Never red: going over a limit is information, not failure. */
export function limitState(spent: number, limit: number): LimitState {
  const raw = limit > 0 ? (spent / limit) * 100 : 0;
  return { pct: Math.min(100, raw), rawPct: Math.round(raw), tone: raw > 85 ? 'warn' : 'ok' };
}

// ---------- Purchase Pause ----------

export function startPause(input: { title: string; amount: number; tag: PauseTag }, now: Date, id: Id): PurchasePause {
  return {
    id, title: input.title.trim(), amount: Math.round(input.amount * 100) / 100, tag: input.tag,
    createdAt: now.toISOString(), endsAt: new Date(now.getTime() + PAUSE_MS).toISOString(), status: 'waiting', decidedAt: null,
  };
}

export const pauseLeftSec = (p: PurchasePause, now: Date): number => Math.max(0, Math.ceil((new Date(p.endsAt).getTime() - now.getTime()) / 1000));
export const pauseEnded = (p: PurchasePause, now: Date): boolean => pauseLeftSec(p, now) === 0;
/** 0 to 1 */
export function pauseProgress(p: PurchasePause, now: Date): number {
  const total = new Date(p.endsAt).getTime() - new Date(p.createdAt).getTime();
  return total > 0 ? Math.min(1, Math.max(0, (now.getTime() - new Date(p.createdAt).getTime()) / total)) : 1;
}

/** "21:14:08" */
export function hms(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

export const waitingPauses = (pauses: PurchasePause[]): PurchasePause[] =>
  pauses.filter((p) => p.status === 'waiting').sort((a, b) => a.endsAt.localeCompare(b.endsAt));

export function setPauseTag(p: PurchasePause, tag: PauseTag): PurchasePause {
  return p.status === 'waiting' ? { ...p, tag } : p;
}

const decide = (p: PurchasePause, status: PurchasePause['status'], now: Date): PurchasePause =>
  p.status === 'waiting' ? { ...p, status, decidedAt: now.toISOString() } : p;

/** "Skip it": the money stays with you. Allowed any time, even before the timer ends. */
export const skipPause = (p: PurchasePause, now: Date): PurchasePause => decide(p, 'skipped', now);
export const savePause = (p: PurchasePause, now: Date): PurchasePause => decide(p, 'saved', now);

/** "I still want it": only once the cooling-off is over. The purchase becomes an expense. */
export function buyPause(p: PurchasePause, now: Date, expenseId: Id): { pause: PurchasePause; expense: Expense } | null {
  if (p.status !== 'waiting' || !pauseEnded(p, now)) return null;
  return { pause: decide(p, 'bought', now), expense: newExpense({ title: p.title, amount: p.amount, category: 'Shopping', pay: 'UPI' }, now, expenseId) };
}

/** Money kept by pausing: skipped or moved to the goal, decided in the same month as `today`. */
export function keptThisMonth(pauses: PurchasePause[], today: string): number {
  const month = today.slice(0, 7);
  return pauses
    .filter((p) => (p.status === 'skipped' || p.status === 'saved') && p.decidedAt && localDay(new Date(p.decidedAt)).slice(0, 7) === month)
    .reduce((n, p) => n + p.amount, 0);
}

/** How the week looks now and if you buy: for the "Is it in budget?" question. */
export function budgetCheck(expenses: Expense[], today: string, weeklyLimit: number, amount: number) {
  const now = spentThisWeek(expenses, today);
  return { now: limitState(now, weeklyLimit), after: limitState(now + amount, weeklyLimit), spentNow: now, spentAfter: now + amount };
}

/** Spending in these counts as wants, not needs. */
const WANT_CATEGORIES: ExpenseCategory[] = ['Shopping', 'Fun'];

export function wantsThisMonth(expenses: Expense[], today: string): number {
  const month = today.slice(0, 7);
  return sum(everyday(expenses).filter((e) => e.day.startsWith(month) && WANT_CATEGORIES.includes(e.category)));
}

/** The month's wants budget now and if you buy. */
export function wantsCheck(expenses: Expense[], today: string, budget: number, amount: number) {
  const now = wantsThisMonth(expenses, today);
  return { now: limitState(now, budget), after: limitState(now + amount, budget), spentNow: now, spentAfter: now + amount };
}

/** "Move to savings goal". A goal needs a name and a target first. */
export function addToGoal(s: MoneySettings, amount: number): MoneySettings {
  return s.goalName && s.goalTarget > 0 ? { ...s, goalSaved: s.goalSaved + amount } : s;
}
export const hasGoal = (s: MoneySettings): boolean => !!s.goalName && s.goalTarget > 0;
