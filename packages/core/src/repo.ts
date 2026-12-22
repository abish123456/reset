import type { Task } from './types';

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
  getSetting<T>(key: string): Promise<T | null>;
  setSetting<T>(key: string, value: T): Promise<void>;
}

// ---------- in-memory ----------
export interface Persistence {
  load(): string | null;
  save(snapshot: string): void;
}

interface Snapshot {
  tasks: Task[];
  settings: Record<string, unknown>;
}

/** Keeps everything in memory. Pass `persistence` (e.g. localStorage) to survive reloads. */
export function createMemoryRepo(persistence?: Persistence): Repo {
  let tasks: Task[] = [];
  let settings: Record<string, unknown> = {};
  const flush = () => persistence?.save(JSON.stringify({ tasks, settings } satisfies Snapshot));
  return {
    async init() {
      const raw = persistence?.load();
      if (raw) {
        try {
          const snap = JSON.parse(raw) as Snapshot;
          tasks = snap.tasks ?? [];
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
    async getSetting<T>(key: string) {
      return key in settings ? (settings[key] as T) : null;
    },
    async setSetting<T>(key: string, value: T) {
      settings[key] = value;
      flush();
    },
  };
}

// ---------- SQL (SQLite) ----------
export interface SqlDriver {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: ReadonlyArray<string | number | null>): Promise<void>;
  all<T>(sql: string, params?: ReadonlyArray<string | number | null>): Promise<T[]>;
}

const SCHEMA_VERSION = 1;

const SCHEMA_V1 = `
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

interface TaskRow {
  id: string; title: string; project_id: string | null; status: Task['status'];
  big: number; essential: number; estimate_min: number | null; minimum_version: string | null;
  due_date: string | null; worked_sec: number; missed: number; parked: number;
  completed_at: string | null; created_at: string; updated_at: string;
}

const fromRow = (r: TaskRow): Task => ({
  id: r.id, title: r.title, projectId: r.project_id, status: r.status,
  big: r.big === 1, essential: r.essential === 1, estimateMin: r.estimate_min,
  minimumVersion: r.minimum_version, dueDate: r.due_date, workedSec: r.worked_sec,
  missed: r.missed === 1, parked: r.parked === 1, completedAt: r.completed_at,
  createdAt: r.created_at, updatedAt: r.updated_at,
});

export function createSqlRepo(db: SqlDriver): Repo {
  return {
    async init() {
      const [v] = await db.all<{ user_version: number }>('pragma user_version');
      if ((v?.user_version ?? 0) < SCHEMA_VERSION) {
        await db.exec(SCHEMA_V1);
        await db.exec(`pragma user_version = ${SCHEMA_VERSION}`);
      }
    },
    async listTasks() {
      const rows = await db.all<TaskRow>('select * from tasks where deleted_at is null order by created_at, id');
      return rows.map(fromRow);
    },
    async saveTask(t) {
      await db.run(
        `insert into tasks (id, title, project_id, status, big, essential, estimate_min, minimum_version, due_date,
           worked_sec, missed, parked, completed_at, created_at, updated_at, deleted_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, null)
         on conflict(id) do update set
           title = excluded.title, project_id = excluded.project_id, status = excluded.status, big = excluded.big,
           essential = excluded.essential, estimate_min = excluded.estimate_min, minimum_version = excluded.minimum_version,
           due_date = excluded.due_date, worked_sec = excluded.worked_sec, missed = excluded.missed, parked = excluded.parked,
           completed_at = excluded.completed_at, updated_at = excluded.updated_at, deleted_at = null`,
        [t.id, t.title, t.projectId, t.status, t.big ? 1 : 0, t.essential ? 1 : 0, t.estimateMin, t.minimumVersion,
         t.dueDate, t.workedSec, t.missed ? 1 : 0, t.parked ? 1 : 0, t.completedAt, t.createdAt, t.updatedAt],
      );
    },
    async deleteTask(id, now) {
      const iso = now.toISOString();
      await db.run('update tasks set deleted_at = ?, updated_at = ? where id = ?', [iso, iso, id]);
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
  };
}
