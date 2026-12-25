import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTIFICATION_SETTINGS, clockLabel, deliveryTime, flushDue, groupInbox, markAllRead, markRead, mergeSettings, overdueIds,
  pauseReminders, planNotifications, snoozeNotification, startPause, unreadCount, upsertMissedSummary, type InboxItem, type NotificationSettings, type PlanContext, type Task,
  finishDue, newDue, notificationButtons, snoozeAgain, type Due, type PlannedNotification,
} from './index';

const task = (o: Partial<Task> & { id: string }): Task => ({
  title: o.id, projectId: null, status: 'pending', big: false, essential: false, estimateMin: null, minimumVersion: null, dueDate: '2026-12-22',
  startTime: null, workedSec: 0, missed: false, doneMinimum: false, parked: false,
  createdAt: '2026-12-20T08:00:00Z', completedAt: null, updatedAt: '2026-12-20T08:00:00Z', ...o,
});
const at = (h: number, m = 0, d = 22) => new Date(2026, 11, d, h, m);
const settings = (o: Partial<NotificationSettings> = {}): NotificationSettings => ({ ...DEFAULT_NOTIFICATION_SETTINGS, dailyReset: false, ...o });
const ctx = (o: Partial<PlanContext> = {}): PlanContext => ({
  now: at(8), settings: settings(), badDay: false, leaveDays: [], focusUntil: null, dayClosed: false, ...o,
});
const times = (plan: ReturnType<typeof planNotifications>) => plan.map((p) => `${p.kind}@${clockLabel(p.at)}`);

describe('planNotifications', () => {
  const t = task({ id: 'walk', title: 'Evening walk', startTime: '10:00', estimateMin: 45 });

  it('plans the ladder: reminder, +10, +30', () => {
    const plan = planNotifications([t], ctx());
    expect(times(plan)).toEqual(['reminder@10:00', 'follow-up@10:10', 'last-nudge@10:30']);
    expect(plan[0]).toMatchObject({ title: 'Evening walk', body: 'It is time. About 45 min planned.', taskId: 'walk', key: 'walk:reminder:2026-12-22' });
  });

  it('respects the maximum per activity and the escalation switch', () => {
    expect(times(planNotifications([t], ctx({ settings: settings({ maxPerActivity: 2 }) })))).toEqual(['reminder@10:00', 'follow-up@10:10']);
    expect(times(planNotifications([t], ctx({ settings: settings({ escalation: false }) })))).toEqual(['reminder@10:00']);
  });

  it('skips steps that are already in the past', () => {
    expect(times(planNotifications([t], ctx({ now: at(10, 5) })))).toEqual(['follow-up@10:10', 'last-nudge@10:30']);
  });

  it('ignores tasks that are done, parked, untimed or for another day', () => {
    const others = [
      task({ id: 'a', startTime: '11:00', status: 'done' }), task({ id: 'b', startTime: '11:00', parked: true }),
      task({ id: 'c' }), task({ id: 'd', startTime: '11:00', dueDate: '2026-12-25' }),
    ];
    expect(planNotifications(others, ctx())).toEqual([]);
  });

  it("plans tomorrow's tasks too", () => {
    const tomorrow = task({ id: 'e', startTime: '09:00', dueDate: '2026-12-23' });
    expect(planNotifications([tomorrow], ctx())[0]?.at).toBe(at(9, 0, 23).toISOString());
  });

  it('does nothing when notifications or reminders are off', () => {
    expect(planNotifications([t], ctx({ settings: settings({ enabled: false }) }))).toEqual([]);
    expect(planNotifications([t], ctx({ settings: settings({ reminders: false }) }))).toEqual([]);
  });

  it('leave days stay silent', () => {
    expect(planNotifications([t], ctx({ leaveDays: ['2026-12-22'] }))).toEqual([]);
  });

  it('Bad Day Mode only reminds about essentials, and only today', () => {
    const e = task({ id: 'meds', startTime: '10:00', essential: true });
    const tomorrow = task({ id: 'x', startTime: '10:00', dueDate: '2026-12-23' });
    const plan = planNotifications([t, e, tomorrow], ctx({ badDay: true }));
    expect(new Set(plan.map((p) => p.taskId))).toEqual(new Set(['meds', 'x']));
  });

  it('holds reminders during a focus session and collapses them into one', () => {
    const plan = planNotifications([t], ctx({ focusUntil: at(10, 20) }));
    expect(times(plan)).toEqual(['reminder@10:20', 'last-nudge@10:30']);
    // Not held when the setting is off.
    expect(times(planNotifications([t], ctx({ focusUntil: at(10, 20), settings: settings({ holdDuringFocus: false }) })))).toHaveLength(3);
  });

  it('moves reminders in quiet hours to the morning', () => {
    const late = task({ id: 'late', startTime: '23:00' });
    const plan = planNotifications([late], ctx());
    expect(times(plan)).toEqual(['reminder@07:00']);
    expect(new Date(plan[0]!.at).getDate()).toBe(23);
  });

  it('adds the Daily Reset nudge at 21:00 until the day is closed', () => {
    const s = settings({ dailyReset: true });
    expect(times(planNotifications([], ctx({ settings: s })))).toEqual(['ritual@21:00', 'ritual@21:00']);
    const closed = planNotifications([], ctx({ settings: s, dayClosed: true }));
    expect(closed).toHaveLength(1);
    expect(new Date(closed[0]!.at).getDate()).toBe(23);
    expect(planNotifications([], ctx({ settings: s, now: at(21, 30) }))).toHaveLength(1);
  });

  it('merges snoozes that are still in the future and caps the total', () => {
    const snooze = snoozeNotification(t, at(9, 0));
    expect(clockLabel(snooze.at)).toBe('09:10');
    expect(planNotifications([t], ctx(), [snooze])[0]?.key).toBe(snooze.key);
    expect(planNotifications([t], ctx({ now: at(9, 30) }), [snooze]).some((p) => p.key === snooze.key)).toBe(false);
    const many = Array.from({ length: 40 }, (_, i) => task({ id: `t${i}`, startTime: '12:00' }));
    expect(planNotifications(many, ctx())).toHaveLength(60);
  });
});

describe('deliveryTime', () => {
  it('leaves normal times alone', () => {
    expect(deliveryTime(at(12), { settings: settings(), focusUntil: null })).toEqual(at(12));
  });
  it('moves early-morning quiet times to the end of quiet hours the same day', () => {
    expect(deliveryTime(at(5, 30), { settings: settings(), focusUntil: null })).toEqual(at(7, 0));
  });
});

describe('overdueIds', () => {
  const t = task({ id: 'walk', startTime: '10:00' });
  const o = (now: Date, extra: Partial<Parameters<typeof overdueIds>[1]> = {}) => overdueIds([t], { now, settings: settings(), badDay: false, leaveDays: [], ...extra });
  it('waits until the whole ladder has passed (+60 min with 3 reminders)', () => {
    expect(o(at(10, 59))).toEqual([]);
    expect(o(at(11, 0))).toEqual(['walk']);
  });
  it('is quicker with fewer reminders', () => {
    expect(o(at(10, 30), { settings: settings({ escalation: false }) })).toEqual(['walk']);
  });
  it('never marks started, done, already-missed or untimed tasks', () => {
    const now = at(15);
    const ts = [task({ id: 'a', startTime: '10:00', status: 'progress' }), task({ id: 'b', startTime: '10:00', status: 'done' }), task({ id: 'c', startTime: '10:00', missed: true }), task({ id: 'd' })];
    expect(overdueIds(ts, { now, settings: settings(), badDay: false, leaveDays: [] })).toEqual([]);
  });
  it('skips leave days, and non-essentials on a bad day', () => {
    expect(o(at(15), { leaveDays: ['2026-12-22'] })).toEqual([]);
    expect(o(at(15), { badDay: true })).toEqual([]);
    expect(overdueIds([{ ...t, essential: true }], { now: at(15), settings: settings(), badDay: true, leaveDays: [] })).toEqual(['walk']);
  });
});

describe('inbox', () => {
  const plan = planNotifications([task({ id: 'walk', startTime: '10:00' })], ctx());
  it('moves due notifications into the inbox once', () => {
    const first = flushDue([], plan, at(10, 15));
    expect(first.inbox.map((i) => i.id)).toEqual(['walk:reminder:2026-12-22', 'walk:follow-up:2026-12-22']);
    expect(first.inbox.every((i) => i.unread && i.go === 'today')).toBe(true);
    expect(first.waiting).toHaveLength(1);
    expect(first.changed).toBe(true);
    const again = flushDue(first.inbox, plan, at(10, 15));
    expect(again.changed).toBe(false);
    expect(again.inbox).toBe(first.inbox);
  });
  it('points the Daily Reset at the reset screen', () => {
    const p = planNotifications([], ctx({ settings: settings({ dailyReset: true }) }));
    expect(flushDue([], p, at(21, 1)).inbox[0]).toMatchObject({ kind: 'ritual', go: 'reset' });
  });
  it('tracks unread and read', () => {
    const { inbox } = flushDue([], plan, at(11));
    expect(unreadCount(inbox)).toBe(3);
    const one = markRead(inbox, inbox[0]!.id);
    expect(unreadCount(one)).toBe(2);
    expect(unreadCount(markAllRead(one))).toBe(0);
  });
  it('keeps one missed summary per day', () => {
    let inbox: InboxItem[] = [];
    inbox = upsertMissedSummary(inbox, ['Evening walk'], at(18));
    expect(inbox).toHaveLength(1);
    expect(inbox[0]).toMatchObject({ title: '1 item missed today', unread: true, go: 'reset' });
    inbox = markAllRead(inbox);
    expect(upsertMissedSummary(inbox, ['Evening walk'], at(18, 5))[0]?.unread).toBe(false); // same content stays read
    const more = upsertMissedSummary(inbox, ['Evening walk', 'Water'], at(18, 10));
    expect(more).toHaveLength(1);
    expect(more[0]).toMatchObject({ title: '2 items missed today', unread: true });
    expect(upsertMissedSummary(inbox, [], at(19))).toBe(inbox);
  });
  it('groups newest first by day', () => {
    const mk = (id: string, d: Date): InboxItem => ({ id, kind: 'reminder', title: id, body: '', at: d.toISOString(), unread: false, taskId: null, go: 'today' });
    const groups = groupInbox([mk('old', at(9, 0, 18)), mk('y', at(21, 0, 21)), mk('t1', at(9)), mk('t2', at(10))], '2026-12-22');
    expect(groups.map((g) => [g.label, g.items.map((i) => i.id)])).toEqual([['Today', ['t2', 't1']], ['Yesterday', ['y']], ['Earlier', ['old']]]);
  });
});

describe('settings', () => {
  it('fills in defaults for missing or old saved values', () => {
    expect(mergeSettings(null)).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
    expect(mergeSettings({ maxPerActivity: 2 })).toMatchObject({ maxPerActivity: 2, quietFrom: '22:30' });
  });
});

describe('pauseReminders', () => {
  const waiting = startPause({ title: 'Headphones', amount: 4999, tag: 'Want' }, at(9, 15), 'p1');
  it('reminds when the cooling-off ends, and only for waiting pauses', () => {
    const out = pauseReminders([waiting, { ...waiting, id: 'p2', status: 'skipped' }], ctx());
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ key: 'pause:p1', kind: 'pause', taskId: null });
    expect(new Date(out[0]!.at).getTime()).toBe(at(9, 15, 23).getTime());
    expect(out[0]!.body).toContain('Headphones');
  });
  it('waits for quiet hours to end', () => {
    const late = startPause({ title: 'Shoes', amount: 1000, tag: 'Want' }, at(23, 0), 'p3'); // ends 23:00 next day, in quiet hours
    expect(new Date(pauseReminders([late], ctx())[0]!.at).getTime()).toBe(at(7, 0, 24).getTime());
  });
  it('is silent when notifications or the Purchase Pause switch are off', () => {
    expect(pauseReminders([waiting], ctx({ settings: settings({ enabled: false }) }))).toEqual([]);
    expect(pauseReminders([waiting], ctx({ settings: settings({ purchasePause: false }) }))).toEqual([]);
  });
  it('lands in the inbox with a Money target', () => {
    const plan = pauseReminders([waiting], ctx());
    const r = flushDue([], plan, at(10, 0, 23));
    expect(r.inbox[0]).toMatchObject({ id: 'pause:p1', go: 'money', unread: true });
  });
});

describe('not opened for a while', () => {
  const now = new Date(2026, 11, 22, 8, 0);
  const ctx = { now, badDay: false, leaveDays: [] as string[], focusUntil: null, dayClosed: false };
  const comeback = (water: boolean) => planNotifications([], { ...ctx, settings: { ...DEFAULT_NOTIFICATION_SETTINGS, water } }).filter((p) => p.key.startsWith('comeback:'));
  it('asks to be opened once, just after water reminders run out', () => {
    expect(comeback(true)).toMatchObject([{ key: `comeback:2026-12-25`, at: new Date(2026, 11, 25, 10, 0).toISOString() }]);
  });
  it('says nothing when there is nothing that runs out', () => expect(comeback(false)).toEqual([]));
});

describe('a forgotten work timer', () => {
  const now = new Date(2026, 11, 22, 9, 30);
  const ctx = { now, settings: DEFAULT_NOTIFICATION_SETTINGS, badDay: false, leaveDays: [] as string[], focusUntil: null, dayClosed: false };
  const asked = (startedAt: Date) => planNotifications([], { ...ctx, working: { title: 'Report', startedAt: startedAt.toISOString() } }).filter((p) => p.kind === 'work');
  it('asks once, four hours in', () => {
    expect(asked(new Date(2026, 11, 22, 9, 0))).toMatchObject([{ at: new Date(2026, 11, 22, 13, 0).toISOString(), title: 'Still working?' }]);
  });
  it('does not ask again once that moment has passed', () => expect(asked(new Date(2026, 11, 22, 1, 0))).toEqual([]));
});

describe('bills and renewals', () => {
  const now = new Date(2026, 11, 22, 8, 0);
  const ctx = { now, settings: DEFAULT_NOTIFICATION_SETTINGS, badDay: true, leaveDays: ['2026-12-25'], focusUntil: null, dayClosed: false };
  const rent = newDue('r1', { title: 'Rent', amount: null, date: '2026-12-25', every: 'month', everyDays: 28, remindDays: 3 });
  const of = (dues: Due[], extras: PlannedNotification[] = []) => planNotifications([], { ...ctx, dues }, extras).filter((p) => p.kind === 'due');
  it('reminds at nine, leave or not', () => {
    expect(of([rent]).slice(0, 3).map((p) => p.at)).toEqual([new Date(2026, 11, 22, 9).toISOString(), new Date(2026, 11, 24, 9).toISOString(), new Date(2026, 11, 25, 9).toISOString()]);
  });
  it('drops a snooze once the bill is paid', () => {
    const snoozed = snoozeAgain(of([rent])[0]!, now, 90);
    expect(of([rent], [snoozed]).map((p) => p.key)).toContain(snoozed.key);
    expect(of([finishDue(rent, '2026-12-22')], [snoozed]).map((p) => p.key)).not.toContain(snoozed.key);
  });
});

describe('shrink', () => {
  it('offers at most three buttons, with Shrink on the later nudges', () => {
    expect(notificationButtons('reminder')).toEqual(['confirm', 'snooze', 'skip']);
    expect(notificationButtons('follow-up')).toEqual(['confirm', 'shrink', 'snooze']);
    expect(notificationButtons('last-nudge')).toEqual(['confirm', 'shrink', 'skip']);
    expect(notificationButtons('water')).toEqual(['confirm', 'snooze', 'skip']);
    expect(notificationButtons('ritual')).toEqual([]);
  });

  it('stops chasing a task once it is started', () => {
    const started = task({ id: 'walk', startTime: '10:00', status: 'progress' });
    expect(times(planNotifications([started], ctx()))).toEqual(['reminder@10:00']);
    expect(times(planNotifications([started], ctx({ now: at(10, 2) })))).toEqual([]);
  });
});
