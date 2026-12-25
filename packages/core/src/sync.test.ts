import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  createMemoryRepo, createMemorySyncServer, createSqlRepo, createSyncer, isSyncedSetting, syncLine,
  type Expense, type Repo, type SqlDriver, type SyncTransport, type Task,
} from './index';

function nodeSqlite(): SqlDriver {
  const db = new DatabaseSync(':memory:');
  return {
    async exec(sql) { db.exec(sql); },
    async run(sql, params = []) { db.prepare(sql).run(...params); },
    async all<T>(sql: string, params: ReadonlyArray<string | number | null> = []) { return db.prepare(sql).all(...params) as T[]; },
  };
}

const task = (id: string, title: string, updatedAt = '2026-12-22T08:00:00.000Z'): Task => ({
  id, title, projectId: null, status: 'pending', big: false, essential: false, estimateMin: null, minimumVersion: null, dueDate: null,
  startTime: null, workedSec: 0, missed: false, doneMinimum: false, parked: false, createdAt: updatedAt, completedAt: null, updatedAt,
});
const expense = (id: string, amount: number): Expense => ({ id, title: 'chai', category: 'Food and drink', pay: 'UPI', amount, day: '2026-12-22', createdAt: '2026-12-22T08:00:00.000Z' });
const me = { id: 'u1', email: 'me@test.dev' };
const other = { id: 'u2', email: 'other@test.dev' };

/** A pretend phone with its own clock. */
async function phone(start = '2026-12-22T10:00:00.000Z', repo: Repo = createMemoryRepo()) {
  let t = Date.parse(start);
  const sync = await createSyncer(repo, () => new Date(t));
  return { sync, repo: sync.repo, inner: repo, later: (min: number) => { t += min * 60_000; } };
}
const titles = async (r: Repo) => (await r.listTasks()).map((t) => t.title).sort();

describe('what travels with the account', () => {
  it('personal data yes, phone settings no', () => {
    for (const k of ['money.settings', 'weekly.latest', 'profile.onboarding', 'notif.leave', 'reset:2026-12-22', 'water:2026-12-22', 'badDay:2026-12-22']) expect(isSyncedSetting(k)).toBe(true);
    for (const k of ['lock.settings', 'notif.settings', 'notif.inbox', 'notif.plan', 'notif.snoozes', 'focus.active', 'lastOpened', 'sync.state']) expect(isSyncedSetting(k)).toBe(false);
  });
});

describe('two phones, one account', () => {
  it('carries everything already on the first phone to the second', async () => {
    const server = createMemorySyncServer();
    const a = await phone();
    await a.repo.saveTask(task('t1', 'Write report'));
    await a.repo.saveExpense(expense('e1', 20));
    await a.repo.setSetting('money.settings', { dailyLimit: 500 });
    await a.repo.setSetting('water:2026-12-22', 3);
    await a.repo.setSetting('lock.settings', { enabled: true });
    await a.sync.run(me, server);
    const b = await phone();
    const out = await b.sync.run(me, server);
    expect(out).toMatchObject({ kind: 'synced' });
    expect(await titles(b.repo)).toEqual(['Write report']);
    expect((await b.repo.listExpenses())[0]?.amount).toBe(20);
    expect(await b.repo.getSetting('money.settings')).toEqual({ dailyLimit: 500 });
    expect(await b.repo.getSetting('water:2026-12-22')).toBe(3);
    expect(await b.repo.getSetting('lock.settings')).toBeNull();
  });

  it('sends later edits and deletes both ways', async () => {
    const server = createMemorySyncServer();
    const a = await phone();
    const b = await phone();
    await a.repo.saveTask(task('t1', 'One'));
    await a.repo.saveExpense(expense('e1', 20));
    await a.sync.run(me, server);
    await b.sync.run(me, server);
    b.later(1);
    await b.repo.saveTask(task('t1', 'One, edited on B'));
    await b.repo.deleteExpense('e1', new Date());
    await b.sync.run(me, server);
    await a.sync.run(me, server);
    expect(await titles(a.repo)).toEqual(['One, edited on B']);
    expect(await a.repo.listExpenses()).toEqual([]);
  });

  it('keeps the newest edit even when the older one syncs last', async () => {
    const server = createMemorySyncServer();
    const a = await phone();
    const b = await phone();
    await a.repo.saveTask(task('t1', 'start'));
    await a.sync.run(me, server);
    await b.sync.run(me, server);
    a.later(1);
    await a.repo.saveTask(task('t1', 'edited first, offline'));
    b.later(5);
    await b.repo.saveTask(task('t1', 'edited later'));
    await b.sync.run(me, server);
    await a.sync.run(me, server); // the older change arrives after
    await b.sync.run(me, server);
    expect(await titles(a.repo)).toEqual(['edited later']);
    expect(await titles(b.repo)).toEqual(['edited later']);
  });

  it('keeps a newer offline edit over an older one from the server', async () => {
    const server = createMemorySyncServer();
    const a = await phone();
    const b = await phone();
    await a.repo.saveTask(task('t1', 'start'));
    await a.sync.run(me, server);
    await b.sync.run(me, server);
    b.later(1);
    await b.repo.saveTask(task('t1', 'older, already sent'));
    await b.sync.run(me, server);
    a.later(10);
    await a.repo.saveTask(task('t1', 'newer, not yet sent'));
    await a.sync.run(me, server);
    await b.sync.run(me, server);
    expect(await titles(b.repo)).toEqual(['newer, not yet sent']);
    expect(await titles(a.repo)).toEqual(['newer, not yet sent']);
  });

  it('lets the account\'s settings win over a new phone\'s own', async () => {
    const server = createMemorySyncServer();
    const a = await phone();
    await a.repo.setSetting('money.settings', { dailyLimit: 500 });
    await a.sync.run(me, server);
    const b = await phone();
    await b.repo.setSetting('money.settings', { dailyLimit: 1000 });
    await b.sync.run(me, server);
    expect(await b.repo.getSetting('money.settings')).toEqual({ dailyLimit: 500 });
  });

  it('does not resend what it has already sent', async () => {
    const server = createMemorySyncServer();
    const a = await phone();
    await a.repo.saveTask(task('t1', 'One'));
    expect(await a.sync.run(me, server)).toMatchObject({ pushed: 1 });
    expect(await a.sync.run(me, server)).toMatchObject({ pushed: 0, applied: 0 });
    expect(a.sync.info().pending).toBe(0);
  });
});

describe('bad network', () => {
  it('keeps changes until they are really sent', async () => {
    const server = createMemorySyncServer();
    let down = true;
    const flaky: SyncTransport = {
      push: (i) => (down ? Promise.reject(new Error('offline')) : server.push(i)),
      pull: (s, l) => server.pull(s, l),
    };
    const a = await phone();
    await a.repo.saveTask(task('t1', 'One'));
    await expect(a.sync.run(me, flaky)).rejects.toThrow('offline');
    expect(a.sync.info().pending).toBe(1);
    down = false;
    await a.sync.run(me, flaky);
    expect(a.sync.info().pending).toBe(0);
    expect(await server.pull(0, 10)).toHaveLength(1);
  });

  it('says what arrived even when sending then fails', async () => {
    const server = createMemorySyncServer();
    const a = await phone();
    const b = await phone();
    await a.sync.run(me, server);
    await b.sync.run(me, server);
    await a.repo.saveTask(task('t1', 'from A'));
    await a.sync.run(me, server);
    await b.repo.saveTask(task('t2', 'from B'));
    const noSending: SyncTransport = { pull: (s, l) => server.pull(s, l), push: () => Promise.reject(new Error('offline')) };
    await expect(b.sync.run(me, noSending)).rejects.toThrow('offline');
    expect(b.sync.info().received).toBe(1);
    expect(await titles(b.repo)).toEqual(['from A', 'from B']);
  });

  it('remembers pending changes across an app restart', async () => {
    const server = createMemorySyncServer();
    const a = await phone();
    await a.sync.run(me, server);
    await a.repo.saveTask(task('t1', 'made offline'));
    const again = await phone('2026-12-22T11:00:00.000Z', a.inner);
    expect(again.sync.info()).toMatchObject({ pending: 1, owner: me });
    await again.sync.run(me, server);
    expect(await server.pull(0, 10)).toHaveLength(1);
  });

  it('does not lose an edit made while it was sending', async () => {
    const server = createMemorySyncServer();
    const a = await phone();
    await a.repo.saveTask(task('t1', 'first'));
    let edit = true;
    const slow: SyncTransport = {
      pull: (s, l) => server.pull(s, l),
      async push(items) {
        await server.push(items);
        if (edit) { edit = false; await a.repo.saveTask(task('t1', 'changed during send')); }
      },
    };
    await a.sync.run(me, slow);
    expect(a.sync.info().pending).toBe(1);
    await a.sync.run(me, slow);
    const [item] = await server.pull(0, 10);
    expect((item?.data as Task).title).toBe('changed during send');
  });

  it('does not lose an edit whose write is still in progress when a sync runs', async () => {
    const server = createMemorySyncServer();
    const inner = createMemoryRepo();
    let release = () => {};
    let hold = false;
    const slowRepo: Repo = {
      ...inner,
      async saveTask(t) { if (hold) await new Promise<void>((r) => { release = r; }); await inner.saveTask(t); },
    };
    const a = await phone('2026-12-22T10:00:00.000Z', slowRepo);
    await a.repo.saveTask(task('t1', 'old'));
    await a.sync.run(me, server);
    hold = true;
    const writing = a.repo.saveTask(task('t1', 'new'));
    await new Promise((r) => setTimeout(r, 0));
    await a.sync.run(me, server); // reads the old value
    release();
    await writing;
    hold = false;
    await a.sync.run(me, server);
    const [item] = await server.pull(0, 10);
    expect((item?.data as Task).title).toBe('new');
  });
});

describe('another account on the same phone', () => {
  it('stops and asks instead of mixing data', async () => {
    const server = createMemorySyncServer();
    const a = await phone();
    await a.repo.saveTask(task('t1', 'mine'));
    await a.sync.run(me, server);
    const theirs = createMemorySyncServer();
    expect(await a.sync.run(other, theirs)).toEqual({ kind: 'other-account', ownerEmail: me.email });
    expect(await theirs.pull(0, 10)).toEqual([]);
  });

  it('adds the data to the new account only after being told to', async () => {
    const a = await phone();
    await a.repo.saveTask(task('t1', 'mine'));
    await a.sync.run(me, createMemorySyncServer());
    const theirs = createMemorySyncServer();
    await a.sync.adopt(other);
    expect(await a.sync.run(other, theirs)).toMatchObject({ kind: 'synced', pushed: 1 });
  });

  it('asks when only daily reset notes are on the phone', async () => {
    const a = await phone();
    await a.repo.setSetting('reset:2026-12-22', { win: 'private note' });
    await a.sync.run(me, createMemorySyncServer());
    expect(await a.sync.run(other, createMemorySyncServer())).toMatchObject({ kind: 'other-account' });
  });

  it('lets a new account take the data once the old one is deleted', async () => {
    const a = await phone();
    await a.repo.saveTask(task('t1', 'mine'));
    await a.sync.run(me, createMemorySyncServer());
    await a.sync.forget(me.id);
    expect(a.sync.info()).toMatchObject({ owner: null, pending: 0, lastSyncedAt: null });
    expect(await titles(a.repo)).toEqual(['mine']);
    expect(await a.sync.run(other, createMemorySyncServer())).toMatchObject({ kind: 'synced', pushed: 1 });
  });

  it('keeps the data with its owner when a different account is deleted', async () => {
    const a = await phone();
    await a.repo.saveTask(task('t1', 'mine'));
    await a.sync.run(me, createMemorySyncServer());
    await a.sync.forget(other.id);
    expect(a.sync.info().owner).toEqual(me);
  });

  it('moves over without asking when the phone has no records', async () => {
    const a = await phone();
    await a.sync.run(me, createMemorySyncServer());
    expect(await a.sync.run(other, createMemorySyncServer())).toMatchObject({ kind: 'synced' });
  });
});

describe('on the phone database', () => {
  it('syncs between two SQLite phones, edits and deletes included', async () => {
    const server = createMemorySyncServer();
    const make = async () => { const r = createSqlRepo(nodeSqlite()); await r.init(); return phone(undefined, r); };
    const a = await make();
    const b = await make();
    await a.repo.saveTask(task('t1', 'One'));
    await a.repo.saveExpense(expense('e1', 12.5));
    await a.repo.saveThought({ id: 'h1', text: 'call mum', createdAt: '2026-12-22T08:00:00.000Z' });
    await a.repo.addSkip({ id: 's1', taskId: 't1', reason: 'Tired', createdAt: '2026-12-22T08:00:00.000Z' });
    await a.repo.addFocusSession({ id: 'f1', taskId: 't1', title: 'One', minutes: 25, startedAt: '2026-12-22T08:00:00.000Z' });
    await a.repo.savePause({ id: 'p1', title: 'Shoes', amount: 2000, tag: 'Want', createdAt: '2026-12-22T08:00:00.000Z', endsAt: '2026-12-23T08:00:00.000Z', status: 'waiting', decidedAt: null });
    await a.sync.run(me, server);
    expect(await b.sync.run(me, server)).toMatchObject({ applied: 6 });
    for (const list of ['listTasks', 'listExpenses', 'listThoughts', 'listSkips', 'listFocusSessions', 'listPauses'] as const) {
      expect(await b.repo[list]()).toEqual(await a.repo[list]());
    }
    b.later(1);
    await b.repo.deleteThought('h1', new Date('2026-12-22T10:01:00.000Z'));
    await b.sync.run(me, server);
    await a.sync.run(me, server);
    expect(await a.repo.listThoughts()).toEqual([]);
  });

  it('does not send writes made through the local-only storage', async () => {
    const server = createMemorySyncServer();
    const a = await phone();
    await a.repo.saveTask(task('t1', 'One'));
    await a.sync.run(me, server);
    await a.sync.local.saveTask({ ...task('t1', 'One'), missed: true });
    expect(a.sync.info().pending).toBe(0);
  });
});

describe('before any account', () => {
  it('tracks nothing', async () => {
    const a = await phone();
    await a.repo.saveTask(task('t1', 'local'));
    expect(a.sync.info()).toMatchObject({ owner: null, pending: 0 });
  });
  it('announces changes once linked', async () => {
    const a = await phone();
    await a.sync.run(me, createMemorySyncServer());
    let n = 0;
    a.sync.onLocalChange(() => n++);
    await a.repo.saveTask(task('t1', 'x'));
    await a.repo.setSetting('notif.inbox', []);
    expect(n).toBe(1);
  });
});

describe('status line', () => {
  const now = new Date('2026-12-22T12:00:00.000Z');
  it('says how long ago', () => {
    expect(syncLine({ state: 'synced', at: '2026-12-22T11:59:40.000Z' }, now)).toBe('Synced just now');
    expect(syncLine({ state: 'synced', at: '2026-12-22T11:45:00.000Z' }, now)).toBe('Synced 15 min ago');
    expect(syncLine({ state: 'synced', at: '2026-12-22T09:00:00.000Z' }, now)).toBe('Synced 3 h ago');
    expect(syncLine({ state: 'synced', at: '2026-12-20T09:00:00.000Z' }, now)).toBe('Synced 2 d ago');
  });
  it('counts what is waiting', () => {
    expect(syncLine({ state: 'waiting', pending: 1 }, now)).toBe('1 change waiting to sync');
    expect(syncLine({ state: 'error', pending: 3 }, now)).toBe('Could not sync. 3 changes waiting on this device');
    expect(syncLine({ state: 'error', pending: 0 }, now)).toMatch(/safe on this device/);
  });
});
