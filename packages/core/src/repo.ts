import type { Expense, FocusSession, ParkedThought, PurchasePause, SkipRecord, Task } from './types';

/**
 * Storage the apps talk to. The device is the source of truth (offline first).
 * Two implementations: in-memory (web, tests) and SQL (phones) built on a tiny SqlDriver.
 * Nothing is hard-deleted: deleteTask sets deleted_at so sync can tell other devices.
 */
export interface Repo {
  init(): Promise<void>;
  listTasks(): Promise<Task[]>;
  /** Insert or update by id. */
  saveTask(task: Task): Promise<void>;
  deleteTask(id: string, now: Date): Promise<void>;
  addSkip(record: SkipRecord): Promise<void>;
  listSkips(): Promise<SkipRecord[]>;
  /** Ignores a session id it already has, so a retry cannot double-count. */
  addFocusSession(session: FocusSession): Promise<void>;
  listFocusSessions(): Promise<FocusSession[]>;
  saveThought(thought: ParkedThought): Promise<void>;
  listThoughts(): Promise<ParkedThought[]>;
  deleteThought(id: string, now: Date): Promise<void>;
  saveExpense(expense: Expense): Promise<void>;
  listExpenses(): Promise<Expense[]>;
  deleteExpense(id: string, now: Date): Promise<void>;
  savePause(pause: PurchasePause): Promise<void>;
  listPauses(): Promise<PurchasePause[]>;
  getSetting<T>(key: string): Promise<T | null>;
  setSetting<T>(key: string, value: T): Promise<void>;
  /** Every stored setting by key. Used by the data export so nothing is left out. */
  listSettings(): Promise<Record<string, unknown>>;
}

// ---------- in-memory ----------
export interface Persistence {
  load(): string | null;
  save(snapshot: string): void;
}

interface Snapshot {
  tasks: Task[];
  skips?: SkipRecord[];
  focus?: FocusSession[];
  thoughts?: ParkedThought[];
  expenses?: Expense[];
  pauses?: PurchasePause[];
  settings: Record<string, unknown>;
}

/** Keeps everything in memory. Pass `persistence` (e.g. localStorage) to survive reloads. */
export function createMemoryRepo(persistence?: Persistence): Repo {
  let tasks: Task[] = [];
  let skips: SkipRecord[] = [];
  let focus: FocusSession[] = [];
  let thoughts: ParkedThought[] = [];
  let expenses: Expense[] = [];
  let pauses: PurchasePause[] = [];
  let settings: Record<string, unknown> = {};
  const flush = () => persistence?.save(JSON.stringify({ tasks, skips, focus, thoughts, expenses, pauses, settings } satisfies Snapshot));
  return {
    async init() {
      const raw = persistence?.load();
      if (raw) {
        try {
          const snap = JSON.parse(raw) as Snapshot;
          // Older snapshots predate some fields; fill them in rather than crash.
          tasks = (snap.tasks ?? []).map((t) => ({ ...t, doneMinimum: t.doneMinimum ?? false, startTime: t.startTime ?? null }));
          skips = snap.skips ?? [];
          focus = snap.focus ?? [];
          thoughts = snap.thoughts ?? [];
          expenses = snap.expenses ?? [];
          pauses = snap.pauses ?? [];
          settings = snap.settings ?? {};
        } catch {
          /* a corrupt snapshot starts fresh rather than crashing the app */
        }
      }
    },
    async listTasks() {
      return tasks.map((t) => ({ ...t }));
    },
    async saveTask(task) {
      const i = tasks.findIndex((t) => t.id === task.id);
      if (i >= 0) tasks[i] = { ...task };
      else tasks.push({ ...task });
      flush();
    },
    async deleteTask(id) {
      tasks = tasks.filter((t) => t.id !== id);
      flush();
    },
    async addSkip(record) {
      if (!skips.some((x) => x.id === record.id)) skips.push({ ...record });
      flush();
    },
    async listSkips() {
      return skips.map((r) => ({ ...r }));
    },
    async addFocusSession(session) {
      if (!focus.some((x) => x.id === session.id)) focus.push({ ...session });
      flush();
    },
    async listFocusSessions() {
      return focus.map((x) => ({ ...x }));
    },
    async saveThought(thought) {
      const i = thoughts.findIndex((x) => x.id === thought.id);
      if (i >= 0) thoughts[i] = { ...thought };
      else thoughts.push({ ...thought });
      flush();
    },
    async listThoughts() {
      return thoughts.map((x) => ({ ...x }));
    },
    async deleteThought(id) {
      thoughts = thoughts.filter((x) => x.id !== id);
      flush();
    },
    async saveExpense(e) {
      const i = expenses.findIndex((x) => x.id === e.id);
      if (i >= 0) expenses[i] = { ...e };
      else expenses.push({ ...e });
      flush();
    },
    async listExpenses() {
      return expenses.map((x) => ({ ...x }));
    },
    async deleteExpense(id) {
      expenses = expenses.filter((x) => x.id !== id);
      flush();
    },
    async savePause(p) {
      const i = pauses.findIndex((x) => x.id === p.id);
      if (i >= 0) pauses[i] = { ...p };
      else pauses.push({ ...p });
      flush();
    },
    async listPauses() {
      return pauses.map((x) => ({ ...x }));
    },
    async getSetting<T>(key: string) {
      return key in settings ? (settings[key] as T) : null;
    },
    async setSetting<T>(key: string, value: T) {
      settings[key] = value;
      flush();
    },
    async listSettings() {
      return JSON.parse(JSON.stringify(settings)) as Record<string, unknown>;
    },
  };
}

// ---------- SQL (SQLite) ----------
export interface SqlDriver {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: ReadonlyArray<string | number | null>): Promise<void>;
  all<T>(sql: string, params?: ReadonlyArray<string | number | null>): Promise<T[]>;
}

export const SCHEMA_VERSION = 6;

export const SCHEMA_V1 = `
create table if not exists tasks (
  id text primary key not null,
  title text not null,
  project_id text,
  status text not null default 'pending',
  big integer not null default 0,
  essential integer not null default 0,
  estimate_min integer,
  minimum_version text,
  due_date text,
  worked_sec integer not null default 0,
  missed integer not null default 0,
  parked integer not null default 0,
  completed_at text,
  created_at text not null,
  updated_at text not null,
  deleted_at text
);
create index if not exists tasks_updated on tasks (updated_at);
create table if not exists settings (
  key text primary key not null,
  value text not null
);
`;

/** v2: remember tasks finished via their smallest version, and why tasks were skipped. */
export const SCHEMA_V2 = `
alter table tasks add column done_minimum integer not null default 0;
create table if not exists skip_reasons (
  id text primary key not null,
  task_id text,
  reason text not null,
  created_at text not null
);
create index if not exists skip_reasons_created on skip_reasons (created_at);
`;

/** v3: a planned start time (HH:MM) so tasks can sit on the Today timeline. */
export const SCHEMA_V3 = `
alter table tasks add column start_time text;
`;

/** v4: focus sessions and parked thoughts. */
export const SCHEMA_V4 = `
create table if not exists focus_sessions (
  id text primary key not null,
  task_id text,
  title text not null,
  minutes integer not null,
  started_at text not null
);
create index if not exists focus_sessions_started on focus_sessions (started_at);
create table if not exists parked_thoughts (
  id text primary key not null,
  text text not null,
  created_at text not null,
  deleted_at text
);
`;

/** v7: how often a focus session was paused. */
export const SCHEMA_V7 = `
alter table focus_sessions add column interruptions integer not null default 0;
`;

/** v6: repeating tasks. */
export const SCHEMA_V6 = `
alter table tasks add column repeat_rule text;
alter table tasks add column series_id text;
`;

/** v5: expenses and Purchase Pauses. */
export const SCHEMA_V5 = `
create table if not exists expenses (
  id text primary key not null,
  title text not null,
  category text not null,
  pay text not null,
  amount real not null,
  day text not null,
  created_at text not null,
  updated_at text not null,
  deleted_at text
);
create index if not exists expenses_day on expenses (day);
create table if not exists purchase_pauses (
  id text primary key not null,
  title text not null,
  amount real not null,
  tag text not null,
  created_at text not null,
  ends_at text not null,
  status text not null default 'waiting',
  decided_at text,
  updated_at text not null
);
`;

interface TaskRow {
  id: string; title: string; project_id: string | null; status: Task['status'];
  big: number; essential: number; done_minimum: number; estimate_min: number | null; minimum_version: string | null;
  due_date: string | null; start_time: string | null; worked_sec: number; missed: number; parked: number;
  completed_at: string | null; created_at: string; updated_at: string; repeat_rule: string | null; series_id: string | null;
}

const fromRow = (r: TaskRow): Task => ({
  id: r.id, title: r.title, projectId: r.project_id, status: r.status,
  big: r.big === 1, essential: r.essential === 1, estimateMin: r.estimate_min,
  minimumVersion: r.minimum_version, dueDate: r.due_date, startTime: r.start_time, workedSec: r.worked_sec,
  missed: r.missed === 1, doneMinimum: r.done_minimum === 1, parked: r.parked === 1, completedAt: r.completed_at,
  createdAt: r.created_at, updatedAt: r.updated_at,
  ...(r.repeat_rule ? { repeat: r.repeat_rule as Task['repeat'] } : {}), ...(r.series_id ? { seriesId: r.series_id } : {}),
});

export function createSqlRepo(db: SqlDriver): Repo {
  return {
    async init() {
      const [v] = await db.all<{ user_version: number }>('pragma user_version');
      let version = v?.user_version ?? 0;
      // Step through each version so a phone on any older version upgrades in place.
      if (version < 1) {
        await db.exec(SCHEMA_V1);
        await db.exec('pragma user_version = 1');
        version = 1;
      }
      if (version < 2) {
        await db.exec(SCHEMA_V2);
        await db.exec('pragma user_version = 2');
        version = 2;
      }
      if (version < 3) {
        await db.exec(SCHEMA_V3);
        await db.exec('pragma user_version = 3');
        version = 3;
      }
      if (version < 4) {
        await db.exec(SCHEMA_V4);
        await db.exec('pragma user_version = 4');
        version = 4;
      }
      if (version < 5) {
        await db.exec(SCHEMA_V5);
        await db.exec('pragma user_version = 5');
        version = 5;
      }
      if (version < 6) {
        await db.exec(SCHEMA_V6);
        await db.exec('pragma user_version = 6');
        version = 6;
      }
      if (version < 7) {
        await db.exec(SCHEMA_V7);
        await db.exec('pragma user_version = 7');
      }
    },
    async listTasks() {
      const rows = await db.all<TaskRow>('select * from tasks where deleted_at is null order by created_at, id');
      return rows.map(fromRow);
    },
    async saveTask(t) {
      await db.run(
        `insert into tasks (id, title, project_id, status, big, essential, estimate_min, minimum_version, due_date,
           worked_sec, missed, done_minimum, parked, completed_at, created_at, updated_at, start_time, repeat_rule, series_id, deleted_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, null)
         on conflict(id) do update set
           title = excluded.title, project_id = excluded.project_id, status = excluded.status, big = excluded.big,
           essential = excluded.essential, estimate_min = excluded.estimate_min, minimum_version = excluded.minimum_version,
           due_date = excluded.due_date, worked_sec = excluded.worked_sec, missed = excluded.missed, done_minimum = excluded.done_minimum, parked = excluded.parked,
           completed_at = excluded.completed_at, updated_at = excluded.updated_at, start_time = excluded.start_time, repeat_rule = excluded.repeat_rule, series_id = excluded.series_id, deleted_at = null`,
        [t.id, t.title, t.projectId, t.status, t.big ? 1 : 0, t.essential ? 1 : 0, t.estimateMin, t.minimumVersion,
         t.dueDate, t.workedSec, t.missed ? 1 : 0, t.doneMinimum ? 1 : 0, t.parked ? 1 : 0, t.completedAt, t.createdAt, t.updatedAt, t.startTime, t.repeat ?? null, t.seriesId ?? null],
      );
    },
    async deleteTask(id, now) {
      const iso = now.toISOString();
      await db.run('update tasks set deleted_at = ?, updated_at = ? where id = ?', [iso, iso, id]);
    },
    async addSkip(r) {
      await db.run('insert into skip_reasons (id, task_id, reason, created_at) values (?, ?, ?, ?) on conflict(id) do nothing', [r.id, r.taskId, r.reason, r.createdAt]);
    },
    async listSkips() {
      const rows = await db.all<{ id: string; task_id: string | null; reason: SkipRecord['reason']; created_at: string }>('select * from skip_reasons order by created_at, id');
      return rows.map((r) => ({ id: r.id, taskId: r.task_id, reason: r.reason, createdAt: r.created_at }));
    },
    async addFocusSession(f) {
      await db.run('insert into focus_sessions (id, task_id, title, minutes, started_at, interruptions) values (?, ?, ?, ?, ?, ?) on conflict(id) do nothing', [f.id, f.taskId, f.title, f.minutes, f.startedAt, f.interruptions ?? 0]);
    },
    async listFocusSessions() {
      const rows = await db.all<{ id: string; task_id: string | null; title: string; minutes: number; started_at: string; interruptions: number }>('select * from focus_sessions order by started_at, id');
      return rows.map((r) => ({ id: r.id, taskId: r.task_id, title: r.title, minutes: r.minutes, startedAt: r.started_at, ...(r.interruptions ? { interruptions: r.interruptions } : {}) }));
    },
    async saveThought(t) {
      await db.run(
        'insert into parked_thoughts (id, text, created_at, deleted_at) values (?, ?, ?, null) on conflict(id) do update set text = excluded.text, deleted_at = null',
        [t.id, t.text, t.createdAt],
      );
    },
    async listThoughts() {
      const rows = await db.all<{ id: string; text: string; created_at: string }>('select id, text, created_at from parked_thoughts where deleted_at is null order by created_at, id');
      return rows.map((r) => ({ id: r.id, text: r.text, createdAt: r.created_at }));
    },
    async deleteThought(id, now) {
      await db.run('update parked_thoughts set deleted_at = ? where id = ?', [now.toISOString(), id]);
    },
    async saveExpense(e) {
      await db.run(
        `insert into expenses (id, title, category, pay, amount, day, created_at, updated_at, deleted_at) values (?, ?, ?, ?, ?, ?, ?, ?, null)
         on conflict(id) do update set title = excluded.title, category = excluded.category, pay = excluded.pay, amount = excluded.amount,
           day = excluded.day, updated_at = excluded.updated_at, deleted_at = null`,
        [e.id, e.title, e.category, e.pay, e.amount, e.day, e.createdAt, e.createdAt],
      );
    },
    async listExpenses() {
      const rows = await db.all<{ id: string; title: string; category: Expense['category']; pay: Expense['pay']; amount: number; day: string; created_at: string }>(
        'select id, title, category, pay, amount, day, created_at from expenses where deleted_at is null order by created_at, id',
      );
      return rows.map((r) => ({ id: r.id, title: r.title, category: r.category, pay: r.pay, amount: r.amount, day: r.day, createdAt: r.created_at }));
    },
    async deleteExpense(id, now) {
      const iso = now.toISOString();
      await db.run('update expenses set deleted_at = ?, updated_at = ? where id = ?', [iso, iso, id]);
    },
    async savePause(p) {
      await db.run(
        `insert into purchase_pauses (id, title, amount, tag, created_at, ends_at, status, decided_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict(id) do update set tag = excluded.tag, status = excluded.status, decided_at = excluded.decided_at, updated_at = excluded.updated_at`,
        [p.id, p.title, p.amount, p.tag, p.createdAt, p.endsAt, p.status, p.decidedAt, p.decidedAt ?? p.createdAt],
      );
    },
    async listPauses() {
      const rows = await db.all<{ id: string; title: string; amount: number; tag: PurchasePause['tag']; created_at: string; ends_at: string; status: PurchasePause['status']; decided_at: string | null }>(
        'select id, title, amount, tag, created_at, ends_at, status, decided_at from purchase_pauses order by created_at, id',
      );
      return rows.map((r) => ({ id: r.id, title: r.title, amount: r.amount, tag: r.tag, createdAt: r.created_at, endsAt: r.ends_at, status: r.status, decidedAt: r.decided_at }));
    },
    async getSetting<T>(key: string) {
      const [row] = await db.all<{ value: string }>('select value from settings where key = ?', [key]);
      return row ? (JSON.parse(row.value) as T) : null;
    },
    async setSetting<T>(key: string, value: T) {
      await db.run(
        'insert into settings (key, value) values (?, ?) on conflict(key) do update set value = excluded.value',
        [key, JSON.stringify(value)],
      );
    },
    async listSettings() {
      const rows = await db.all<{ key: string; value: string }>('select key, value from settings order by key');
      return Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.value) as unknown]));
    },
  };
}
