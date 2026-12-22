import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { createMemoryRepo, createSqlRepo, daysBetween, greeting, localDay, longDate, type Repo, type SqlDriver, type Task } from './index';

const task = (o: Partial<Task> & { id: string }): Task => ({
  title: o.id, projectId: null, status: 'pending', big: false, essential: false, estimateMin: null,
  minimumVersion: null, dueDate: null, workedSec: 0, missed: false, doneMinimum: false, startTime: null, parked: false,
  createdAt: '2026-12-21T08:00:00Z', completedAt: null, updatedAt: '2026-12-21T08:00:00Z', ...o,
});

/** Real SQLite (Node's built-in) behind the same driver interface the phone uses. */
function nodeSqlite(): SqlDriver {
  const db = new DatabaseSync(':memory:');
  return {
    async exec(sql) { db.exec(sql); },
    async run(sql, params = []) { db.prepare(sql).run(...params); },
    async all<T>(sql: string, params: ReadonlyArray<string | number | null> = []) { return db.prepare(sql).all(...params) as T[]; },
  };
}

const implementations: Array<[string, () => Repo]> = [
  ['memory', () => createMemoryRepo()],
  ['sqlite', () => createSqlRepo(nodeSqlite())],
];

describe.each(implementations)('%s repo', (_name, make) => {
  it('saves, updates and lists tasks with every field intact', async () => {
    const repo = make();
    await repo.init();
    const t = task({ id: 'a', title: 'Pitch', big: true, essential: true, estimateMin: 25, minimumVersion: 'Intro', dueDate: '2026-12-22', workedSec: 90, missed: true, status: 'paused' });
    await repo.saveTask(t);
    expect(await repo.listTasks()).toEqual([t]);
    await repo.saveTask({ ...t, title: 'Pitch v2', status: 'done', completedAt: '2026-12-22T10:00:00Z' });
    const [after] = await repo.listTasks();
    expect(after).toMatchObject({ title: 'Pitch v2', status: 'done', completedAt: '2026-12-22T10:00:00Z' });
    expect(await repo.listTasks()).toHaveLength(1);
  });
  it('lists every setting by key', async () => {
    const repo = make();
    await repo.init();
    expect(await repo.listSettings()).toEqual({});
    await repo.setSetting('water:2026-12-22', 3);
    await repo.setSetting('money.settings', { dailyLimit: 500 });
    expect(await repo.listSettings()).toEqual({ 'water:2026-12-22': 3, 'money.settings': { dailyLimit: 500 } });
  });
  it('deleting hides the task', async () => {
    const repo = make();
    await repo.init();
    await repo.saveTask(task({ id: 'a' }));
    await repo.saveTask(task({ id: 'b' }));
    await repo.deleteTask('a', new Date('2026-12-22T00:00:00Z'));
    expect((await repo.listTasks()).map((t) => t.id)).toEqual(['b']);
  });
  it('stores settings as JSON values', async () => {
    const repo = make();
    await repo.init();
    expect(await repo.getSetting('badDay')).toBeNull();
    await repo.setSetting('badDay', true);
    await repo.setSetting('water:2026-12-22', 5);
    await repo.setSetting('badDay', false);
    expect(await repo.getSetting('badDay')).toBe(false);
    expect(await repo.getSetting('water:2026-12-22')).toBe(5);
  });
  it('init is safe to call twice', async () => {
    const repo = make();
    await repo.init();
    await repo.saveTask(task({ id: 'a' }));
    await repo.init();
    expect(await repo.listTasks()).toHaveLength(1);
  });
});

describe('memory repo persistence', () => {
  it('survives a reload and ignores a corrupt snapshot', async () => {
    let stored: string | null = null;
    const persistence = { load: () => stored, save: (s: string) => { stored = s; } };
    const one = createMemoryRepo(persistence);
    await one.init();
    await one.saveTask(task({ id: 'a' }));
    await one.setSetting('x', 1);
    const two = createMemoryRepo(persistence);
    await two.init();
    expect(await two.listTasks()).toHaveLength(1);
    expect(await two.getSetting('x')).toBe(1);
    const broken = createMemoryRepo({ load: () => '{not json', save: () => {} });
    await broken.init();
    expect(await broken.listTasks()).toEqual([]);
  });
});

describe('sqlite deletion keeps a record for sync', () => {
  it('soft deletes instead of removing the row', async () => {
    const db = nodeSqlite();
    const repo = createSqlRepo(db);
    await repo.init();
    await repo.saveTask(task({ id: 'a' }));
    await repo.deleteTask('a', new Date('2026-12-22T09:00:00Z'));
    const rows = await db.all<{ deleted_at: string }>('select deleted_at from tasks');
    expect(rows).toEqual([{ deleted_at: '2026-12-22T09:00:00.000Z' }]);
  });
});

describe('dates', () => {
  it('uses the local day, a friendly date and a greeting', () => {
    const d = new Date(2026, 11, 22, 8, 5);
    expect(localDay(d)).toBe('2026-12-22');
    expect(longDate(d)).toBe('Tuesday 22 December');
    expect(greeting(8)).toBe('Good morning');
    expect(greeting(13)).toBe('Good afternoon');
    expect(greeting(20)).toBe('Good evening');
    expect(greeting(2)).toBe('Still up');
  });
  it('counts days between', () => {
    expect(daysBetween('2026-12-19', '2026-12-21')).toBe(2);
    expect(daysBetween('2026-12-21', '2026-12-19')).toBe(-2);
  });
});
