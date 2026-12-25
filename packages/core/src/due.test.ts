import { describe, expect, it } from 'vitest';
import { billExpenseId, billsThisWeek, isBillExpense, spentOn, spentThisWeek } from './money';
import { allDues, dueLine, dueOfKey, dueReminders, dueWhen, finishDue, newDue, stillOwed, undoDue, type DueDraft } from './due';

const draft = (over: Partial<DueDraft> = {}): DueDraft => ({ title: 'Rent', amount: 12000, date: '2027-01-31', every: 'month', everyDays: 28, remindDays: 3, ...over });
const rent = () => newDue('a-1', draft());

describe('finishDue', () => {
  it('keeps the chosen day of the month through a short one', () => {
    const feb = finishDue(rent(), '2027-01-30');
    expect(feb.date).toBe('2027-02-28');
    expect(finishDue(feb, '2027-02-28').date).toBe('2027-03-31');
  });

  it('moves by the chosen period', () => {
    const next = (every: DueDraft['every']) => finishDue(newDue('b', draft({ date: '2027-01-15', every })), '2027-01-15').date;
    expect([next('quarter'), next('halfyear'), next('year')]).toEqual(['2027-04-15', '2027-07-15', '2028-01-15']);
  });

  it('counts a recharge from its date, or from today when late', () => {
    const phone = newDue('p', draft({ date: '2027-01-10', every: 'days' }));
    expect(finishDue(phone, '2027-01-08').date).toBe('2027-02-07');
    expect(finishDue(phone, '2027-01-15').date).toBe('2027-02-12');
  });

  it('finishes a one-off, and can be undone', () => {
    const once = finishDue(newDue('c', draft({ every: 'once' })), '2027-01-20');
    expect(once.finished).toBe(true);
    expect(undoDue(once)).toMatchObject({ finished: false, date: '2027-01-31', lastDone: null, undo: null });
  });
});

describe('dueReminders', () => {
  const days = (today: string, over: Partial<DueDraft> = {}) => dueReminders(newDue('a-1', draft(over)), today).map((r) => r.day);

  it('speaks up before, on the day and after', () => {
    expect(days('2027-01-01').slice(0, 5)).toEqual(['2027-01-28', '2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02']);
    expect(days('2027-01-01')).toHaveLength(10);
  });

  it('keeps asking from today once overdue', () => {
    expect(days('2027-02-20')).toEqual(['2027-02-20', '2027-02-21', '2027-02-22', '2027-02-23', '2027-02-24', '2027-02-25', '2027-02-26']);
    expect(dueReminders(rent(), '2027-02-20')[0]!.title).toBe('Rent is overdue');
  });

  it('knows which bill a reminder was about, even snoozed', () => {
    const key = dueReminders(rent(), '2027-01-01')[0]!.key;
    expect(dueOfKey(`snooze:${key}:123`)).toEqual({ id: 'a-1', date: '2027-01-31' });
    expect(stillOwed(key, [rent()])).toBe(true);
    expect(stillOwed(key, [finishDue(rent(), '2027-01-31')])).toBe(false);
  });
});

describe('words', () => {
  it('says how long is left', () => {
    expect(['2027-01-09', '2027-01-10', '2027-01-11', '2027-01-20', '2027-03-05', '2028-01-05'].map((d) => dueWhen(d, '2027-01-10')))
      .toEqual(['1 day overdue', 'Due today', 'Due tomorrow', 'Due in 10 days', 'Due 5 Mar', 'Due 5 Jan 2028']);
  });

  it('sums up for Home and reads back what was saved', () => {
    const { id, ...saved } = rent();
    expect(allDues({ [`due:${id}`]: saved, 'due:gone': null, other: 1 }).map((d) => d.id)).toEqual(['a-1']);
    expect(dueLine([rent()], '2027-01-30')).toBe('Rent · due tomorrow');
    expect(dueLine([], '2027-01-30')).toBe('Nothing added yet');
  });
});

describe('a paid bill in Money', () => {
  const spent = (id: string, amount: number) => ({ id, title: id, category: 'Bills' as const, pay: 'UPI' as const, amount, day: '2027-01-12', createdAt: '2027-01-12T09:00:00Z' });
  const expenses = [spent('chai', 20), spent(billExpenseId('a-1', '2027-01-31'), 12000)];
  it('is listed apart and leaves the limits alone', () => {
    expect(isBillExpense(expenses[1]!)).toBe(true);
    expect([spentOn(expenses, '2027-01-12'), spentThisWeek(expenses, '2027-01-12'), billsThisWeek(expenses, '2027-01-12')]).toEqual([20, 20, 12000]);
  });
});
