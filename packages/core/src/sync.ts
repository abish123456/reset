import type { Repo } from './repo';
import type { Expense, FocusSession, ParkedThought, PurchasePause, SkipRecord, Task } from './types';

/**
 * Sync between this device and the account. The device stays the source of truth: it works offline,
 * remembers what changed, and swaps changes with the server when it can. For the same record, the
 * newest change wins.
 */
export type SyncKind = 'task' | 'skip' | 'focus' | 'thought' | 'expense' | 'pause' | 'setting';

export interface SyncItem {
  kind: SyncKind;
  id: string;
  data: unknown;
  /** When the device made the change. */
  changedAt: string; // ISO
  deleted: boolean;
}

export interface RemoteItem extends SyncItem {
  /** Server order, so a device can ask for "everything after this". */
  seq: number;
}

export interface SyncTransport {
  push(items: SyncItem[]): Promise<void>;
  pull(afterSeq: number, limit: number): Promise<RemoteItem[]>;
}

export interface SyncUser {
  id: string;
  email: string;
}

const SHARED_SETTINGS = new Set(['money.settings', 'weekly.latest', 'profile.onboarding', 'notif.leave', 'water.settings', 'sleep.settings', 'alarms', 'profile.details', 'places', 'home.modules', 'walk.settings', 'walk.ticked', 'travel.settings', 'work.projects', 'fresh.plan']);
const DAILY_SETTING = /^(reset|water|badDay|sleep|office|steps):\d{4}-\d{2}-\d{2}$/;
/** One record per drink, so two phones never overwrite each other. */
const DRINK_SETTING = /^(?:drink|walk|trip|work):\d{4}-\d{2}-\d{2}:[\w-]+$/;

/** One record per bill or renewal. */
const DUE_SETTING = /^due:[\w-]+$/;

/**
 * Settings that belong to the person travel with the account. Settings that belong to this phone
 * (app lock, notification choices and inbox, a running timer) stay on it.
 */
export const isSyncedSetting = (key: string): boolean => SHARED_SETTINGS.has(key) || DAILY_SETTING.test(key) || DRINK_SETTING.test(key) || DUE_SETTING.test(key);

const STATE_KEY = 'sync.state';
const PUSH_BATCH = 200;
const PULL_BATCH = 500;
/** Used when a value has no timestamp of its own, so whatever the account already has wins. */
const OLDEST = '1970-01-01T00:00:00.000Z';

interface Pending {
  changedAt: string;
  deleted: boolean;
}

interface SyncState {
  owner: SyncUser | null;
  cursor: number;
  lastSyncedAt: string | null;
  pending: Record<string, Pending>;
}

const emptyState = (): SyncState => ({ owner: null, cursor: 0, lastSyncedAt: null, pending: {} });
const keyOf = (kind: SyncKind, id: string) => `${kind}:${id}`;

export type SyncOutcome =
  | { kind: 'synced'; pushed: number; applied: number }
  /** This phone's data belongs to another account. Nothing was sent or received. */
  | { kind: 'other-account'; ownerEmail: string };

export interface Syncer {
  /** The same storage, with changes remembered. Everything in the app must write through this. */
  repo: Repo;
  /** Writes that stay on this device: things every device works out for itself, like the "missed" mark. */
  local: Repo;
  run(user: SyncUser, transport: SyncTransport): Promise<SyncOutcome>;
  /** After the person agreed: add what is on this phone to this account. */
  adopt(user: SyncUser): Promise<void>;
  /**
   * That account is gone. If the data here was linked to it, it belongs to no account again;
   * data linked to someone else stays theirs. Nothing on the device is removed.
   */
  forget(userId: string): Promise<void>;
  /** `received` counts records written from the server since the app started, so screens know to re-read. */
  info(): { owner: SyncUser | null; pending: number; lastSyncedAt: string | null; received: number };
  /** Called after a local change that will need sending. */
  onLocalChange(cb: () => void): () => void;
}

interface Local {
  tasks: Task[];
  skips: SkipRecord[];
  focus: FocusSession[];
  thoughts: ParkedThought[];
  expenses: Expense[];
  pauses: PurchasePause[];
  settings: Record<string, unknown>;
}

async function readAll(r: Repo): Promise<Local> {
  return {
    tasks: await r.listTasks(), skips: await r.listSkips(), focus: await r.listFocusSessions(), thoughts: await r.listThoughts(),
    expenses: await r.listExpenses(), pauses: await r.listPauses(), settings: await r.listSettings(),
  };
}

/** Every syncable record on the device with the best timestamp we have for it. */
function inventory(l: Local): Array<{ kind: SyncKind; id: string; data: unknown; changedAt: string }> {
  return [
    ...l.tasks.map((x) => ({ kind: 'task' as const, id: x.id, data: x, changedAt: x.updatedAt })),
    ...l.skips.map((x) => ({ kind: 'skip' as const, id: x.id, data: x, changedAt: x.createdAt })),
    ...l.focus.map((x) => ({ kind: 'focus' as const, id: x.id, data: x, changedAt: x.startedAt })),
    ...l.thoughts.map((x) => ({ kind: 'thought' as const, id: x.id, data: x, changedAt: x.createdAt })),
    ...l.expenses.map((x) => ({ kind: 'expense' as const, id: x.id, data: x, changedAt: x.createdAt })),
    ...l.pauses.map((x) => ({ kind: 'pause' as const, id: x.id, data: x, changedAt: x.decidedAt ?? x.createdAt })),
    ...Object.entries(l.settings).filter(([k]) => isSyncedSetting(k)).map(([k, v]) => ({ kind: 'setting' as const, id: k, data: { value: v }, changedAt: OLDEST })),
  ];
}

/** JSON with keys in a fixed order: the database hands keys back in its own order. */
const canonical = (v: unknown): string => {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${canonical(x)}`).join(',')}}`;
  }
  return JSON.stringify(v ?? null);
};

export async function createSyncer(inner: Repo, now: () => Date = () => new Date()): Promise<Syncer> {
  let state: SyncState = { ...emptyState(), ...((await inner.getSetting<SyncState>(STATE_KEY)) ?? {}) };
  const listeners = new Set<() => void>();

  let received = 0;

  // One write at a time, always of the latest state.
  let saving: Promise<void> = Promise.resolve();
  const save = () => (saving = saving.catch(() => {}).then(() => inner.setSetting(STATE_KEY, state)));

  // Every change gets a later time than the one before, even within the same millisecond.
  let lastStamp = 0;
  const stamp = () => new Date((lastStamp = Math.max(now().getTime(), lastStamp + 1))).toISOString();

  /** Note that a record changed. Returns false while no account is linked: linking uploads everything. */
  async function mark(kind: SyncKind, id: string, deleted: boolean): Promise<boolean> {
    if (!state.owner) return false;
    state.pending[keyOf(kind, id)] = { changedAt: stamp(), deleted };
    await save();
    return true;
  }

  /**
   * Noted before the write, so a crash in between only means re-sending an unchanged value. Noted again after it,
   * so a sync running at the same moment cannot send the old value and then forget the change.
   */
  async function change(kind: SyncKind, id: string, deleted: boolean, write: () => Promise<void>) {
    await mark(kind, id, deleted);
    await write();
    if (await mark(kind, id, deleted)) listeners.forEach((l) => l());
  }

  const repo: Repo = {
    ...inner,
    saveTask: (t) => change('task', t.id, false, () => inner.saveTask(t)),
    deleteTask: (id, at) => change('task', id, true, () => inner.deleteTask(id, at)),
    addSkip: (r) => change('skip', r.id, false, () => inner.addSkip(r)),
    addFocusSession: (f) => change('focus', f.id, false, () => inner.addFocusSession(f)),
    saveThought: (t) => change('thought', t.id, false, () => inner.saveThought(t)),
    deleteThought: (id, at) => change('thought', id, true, () => inner.deleteThought(id, at)),
    saveExpense: (e) => change('expense', e.id, false, () => inner.saveExpense(e)),
    deleteExpense: (id, at) => change('expense', id, true, () => inner.deleteExpense(id, at)),
    savePause: (p) => change('pause', p.id, false, () => inner.savePause(p)),
    setSetting: (key, value) =>
      isSyncedSetting(key) ? change('setting', key, false, () => inner.setSetting(key, value)) : inner.setSetting(key, value),
  };

  async function adopt(user: SyncUser) {
    const items = inventory(await readAll(inner));
    state = { owner: user, cursor: 0, lastSyncedAt: null, pending: {} };
    for (const i of items) state.pending[keyOf(i.kind, i.id)] = { changedAt: i.changedAt, deleted: false };
    await save();
  }

  /** Start writing a change from the server into local storage. Returns null if it is not something we keep. */
  function applyRemote(item: RemoteItem): Promise<void> | null {
    const at = new Date(item.changedAt);
    if (item.deleted) {
      if (item.kind === 'task') return inner.deleteTask(item.id, at);
      if (item.kind === 'thought') return inner.deleteThought(item.id, at);
      if (item.kind === 'expense') return inner.deleteExpense(item.id, at);
      return null;
    }
    const d = item.data as { id?: unknown; value?: unknown } | null;
    if (!d || typeof d !== 'object') return null;
    if (item.kind === 'setting') return isSyncedSetting(item.id) && 'value' in d ? inner.setSetting(item.id, d.value) : null;
    if (d.id !== item.id) return null;
    switch (item.kind) {
      case 'task': return inner.saveTask(d as unknown as Task);
      case 'skip': return inner.addSkip(d as unknown as SkipRecord);
      case 'focus': return inner.addFocusSession(d as unknown as FocusSession);
      case 'thought': return inner.saveThought(d as unknown as ParkedThought);
      case 'expense': return inner.saveExpense(d as unknown as Expense);
      case 'pause': return inner.savePause(d as unknown as PurchasePause);
      default: return null;
    }
  }

  async function pull(transport: SyncTransport): Promise<number> {
    let applied = 0;
    for (;;) {
      const batch = await transport.pull(state.cursor, PULL_BATCH);
      // What the device has now, so a change that is already here (often one we sent ourselves) is not rewritten.
      const have = batch.length ? new Map(inventory(await readAll(inner)).map((i) => [keyOf(i.kind, i.id), canonical(i.data)])) : new Map<string, string>();
      for (const item of batch) {
        const key = keyOf(item.kind, item.id);
        const mine = state.pending[key];
        // A newer change waiting to be sent stays; a tie goes to the server.
        if (!mine || Date.parse(mine.changedAt) <= Date.parse(item.changedAt)) {
          // No await between the check and the write, so a change made meanwhile lands after it and wins.
          const same = item.deleted ? !have.has(key) : have.get(key) === canonical(item.data);
          const write = same ? null : applyRemote(item);
          delete state.pending[key];
          if (write) { await write; applied++; received++; }
        }
        state.cursor = Math.max(state.cursor, item.seq);
      }
      await save();
      if (batch.length < PULL_BATCH) return applied;
    }
  }

  async function push(transport: SyncTransport): Promise<number> {
    const waiting = Object.entries(state.pending);
    if (waiting.length === 0) return 0;
    const local = new Map(inventory(await readAll(inner)).map((i) => [keyOf(i.kind, i.id), i.data]));
    let pushed = 0;
    for (let i = 0; i < waiting.length; i += PUSH_BATCH) {
      const slice = waiting.slice(i, i + PUSH_BATCH);
      const items: SyncItem[] = [];
      for (const [key, p] of slice) {
        const sep = key.indexOf(':');
        const kind = key.slice(0, sep) as SyncKind;
        const id = key.slice(sep + 1);
        if (p.deleted) items.push({ kind, id, data: null, changedAt: p.changedAt, deleted: true });
        else if (local.has(key)) items.push({ kind, id, data: local.get(key), changedAt: p.changedAt, deleted: false });
      }
      if (items.length) await transport.push(items);
      pushed += items.length;
      // Keep anything that changed again while it was being sent.
      for (const [key, p] of slice) if (state.pending[key] === p) delete state.pending[key];
      await save();
    }
    return pushed;
  }

  async function once(user: SyncUser, transport: SyncTransport): Promise<SyncOutcome> {
    if (!state.owner) await adopt(user);
    else if (state.owner.id !== user.id) {
      // An empty phone can simply move to the new account; anything personal on it needs the person's say-so.
      if (inventory(await readAll(inner)).length > 0) return { kind: 'other-account', ownerEmail: state.owner.email };
      await adopt(user);
    }
    const applied = await pull(transport);
    const pushed = await push(transport);
    state.lastSyncedAt = now().toISOString();
    await save();
    return { kind: 'synced', pushed, applied };
  }

  // Never two syncs at once.
  let queue: Promise<unknown> = Promise.resolve();
  const exclusive = <T>(job: () => Promise<T>): Promise<T> => {
    const next = queue.catch(() => {}).then(job);
    queue = next;
    return next;
  };

  return {
    repo,
    local: inner,
    run: (user, transport) => exclusive(() => once(user, transport)),
    adopt: (user) => exclusive(() => adopt(user)),
    forget: (userId) => exclusive(async () => {
      if (state.owner?.id !== userId) return;
      state = emptyState();
      await save();
    }),
    info: () => ({ owner: state.owner, pending: Object.keys(state.pending).length, lastSyncedAt: state.lastSyncedAt, received }),
    onLocalChange(cb) {
      listeners.add(cb);
      return () => { listeners.delete(cb); };
    },
  };
}

/**
 * A stand-in server with the same rules as the database function `sync_push`: newest change wins,
 * every accepted change gets the next number. Used by the tests and the fake-account build.
 */
export function createMemorySyncServer(load?: () => string | null, store?: (s: string) => void): SyncTransport {
  interface Data { seq: number; items: Record<string, RemoteItem> }
  let memory: Data = { seq: 0, items: {} };
  const read = (): Data => {
    const raw = load?.();
    return raw ? (JSON.parse(raw) as Data) : memory;
  };
  const write = (d: Data) => { memory = d; store?.(JSON.stringify(d)); };
  return {
    async push(items) {
      const d = read();
      for (const i of items) {
        const key = keyOf(i.kind, i.id);
        const old = d.items[key];
        if (old && Date.parse(old.changedAt) >= Date.parse(i.changedAt)) continue;
        d.items[key] = { ...(JSON.parse(JSON.stringify(i)) as SyncItem), seq: ++d.seq };
      }
      write(d);
    },
    async pull(afterSeq, limit) {
      return Object.values(read().items).filter((i) => i.seq > afterSeq).sort((a, b) => a.seq - b.seq).slice(0, limit).map((i) => JSON.parse(JSON.stringify(i)) as RemoteItem);
    },
  };
}

// ---------- what to tell the person ----------
export type SyncStatus =
  | { state: 'off' }
  | { state: 'syncing' }
  | { state: 'synced'; at: string }
  | { state: 'waiting'; pending: number }
  | { state: 'error'; pending: number }
  | { state: 'other-account'; ownerEmail: string };

/** A short line about where sync stands. */
export function syncLine(s: SyncStatus, now: Date): string {
  const changes = (n: number) => `${n} ${n === 1 ? 'change' : 'changes'}`;
  switch (s.state) {
    case 'off': return 'Sign in to sync';
    case 'syncing': return 'Syncing…';
    case 'waiting': return `${changes(s.pending)} waiting to sync`;
    case 'error': return s.pending > 0 ? `Could not sync. ${changes(s.pending)} waiting on this device` : 'Could not sync. Your data is safe on this device';
    case 'other-account': return 'Sync is paused: this phone has data from another account';
    case 'synced': {
      const min = Math.floor((now.getTime() - Date.parse(s.at)) / 60_000);
      if (min < 1) return 'Synced just now';
      if (min < 60) return `Synced ${min} min ago`;
      const hours = Math.floor(min / 60);
      return hours < 24 ? `Synced ${hours} h ago` : `Synced ${Math.floor(hours / 24)} d ago`;
    }
  }
}
