import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  SCHEMA_V1, SCHEMA_V2, SCHEMA_V3, createMemoryRepo, createSqlRepo, elapsedSec, extendRun, finishRun, focusLabel, focusMinutesForTask,
  focusMinutesOn, isTimeUp, leftSec, mmss, pauseRun, recentSessions, resumeRun, skipAhead, startRun, whenLabel, type FocusSession, type SqlDriver,
} from './index';

const t0 = new Date(2026, 11, 22, 9, 0, 0);
const plus = (sec: number) => new Date(t0.getTime() + sec * 1000);

describe('focus run', () => {
  it('counts down from the timestamps', () => {
    const run = startRun('Pitch', 't1', 5, t0);
    expect(run.totalSec).toBe(300);
    expect(elapsedSec(run, plus(90))).toBe(90);
    expect(leftSec(run, plus(90))).toBe(210);
    expect(isTimeUp(run, plus(299))).toBe(false);
    expect(isTimeUp(run, plus(300))).toBe(true);
    expect(leftSec(run, plus(900))).toBe(0);
  });

  it('does not count paused time', () => {
    let run = startRun('Pitch', null, 25, t0);
    run = pauseRun(run, plus(60));
    expect(elapsedSec(run, plus(600))).toBe(60); // frozen while paused
    run = resumeRun(run, plus(360));
    expect(elapsedSec(run, plus(420))).toBe(120); // 60 before + 60 after the 300 s break
  });

  it('pause and resume are idempotent', () => {
    const run = startRun('x', null, 5, t0);
    const paused = pauseRun(run, plus(10));
    expect(pauseRun(paused, plus(50))).toBe(paused);
    expect(resumeRun(run, plus(50))).toBe(run);
  });

  it('keep going adds five minutes and resumes', () => {
    let run = startRun('x', null, 5, t0);
    run = extendRun(run, plus(300));
    expect(run.totalSec).toBe(600);
    expect(leftSec(run, plus(300))).toBe(300);
    expect(isTimeUp(run, plus(300))).toBe(false);
  });

  it('skipAhead moves the clock forward', () => {
    const run = skipAhead(startRun('x', null, 5, t0), 60);
    expect(elapsedSec(run, t0)).toBe(60);
  });

  it('survives a clock that went backwards', () => {
    expect(elapsedSec(startRun('x', null, 5, t0), plus(-30))).toBe(0);
  });
});

describe('finishing', () => {
  it('logs the real time, rounded to the minute', () => {
    const s = finishRun(startRun('Pitch', 't1', 25, t0), plus(14 * 60 + 40), 'f1');
    expect(s).toEqual({ id: 'f1', taskId: 't1', title: 'Pitch', minutes: 15, startedAt: t0.toISOString() });
  });
  it('ignores accidental taps', () => {
    expect(finishRun(startRun('x', null, 5, t0), plus(20), 'f1')).toBeNull();
  });
  it('logs at least a minute once it counts', () => {
    expect(finishRun(startRun('x', null, 5, t0), plus(40), 'f1')?.minutes).toBe(1);
  });
});

describe('summaries', () => {
  const s = (id: string, startedAt: Date, minutes: number, taskId: string | null = null): FocusSession => ({ id, taskId, title: id, minutes, startedAt: startedAt.toISOString() });
  const list = [s('a', new Date(2026, 11, 22, 9, 40), 70, 't1'), s('b', new Date(2026, 11, 21, 21, 10), 25), s('c', new Date(2026, 11, 22, 14, 0), 30, 't1')];

  it('adds up a day and a task', () => {
    expect(focusMinutesOn(list, '2026-12-22')).toBe(100);
    expect(focusMinutesOn(list, '2026-12-21')).toBe(25);
    expect(focusMinutesForTask(list, 't1')).toBe(100);
  });
  it('lists newest first and limits', () => {
    expect(recentSessions(list).map((x) => x.id)).toEqual(['c', 'a', 'b']);
    expect(recentSessions(list, 1)).toHaveLength(1);
  });
  it('formats labels', () => {
    expect(mmss(305)).toBe('05:05');
    expect(mmss(-4)).toBe('00:00');
    expect([0, 25, 60, 130, 185].map(focusLabel)).toEqual(['0m', '25m', '1h', '2h 10m', '3h 05m']);
    expect(whenLabel(list[0]!.startedAt, '2026-12-22')).toBe('Today, 09:40');
    expect(whenLabel(list[1]!.startedAt, '2026-12-22')).toBe('Yesterday, 21:10');
    expect(whenLabel(new Date(2026, 11, 18, 8, 5).toISOString(), '2026-12-22')).toBe('18 Dec, 08:05');
  });
});

const session: FocusSession = { id: 'f1', taskId: null, title: 'Reading', minutes: 25, startedAt: '2026-12-21T21:10:00.000Z' };

describe('memory repo', () => {
  it('stores sessions once and thoughts with delete', async () => {
    const saved: string[] = [];
    const repo = createMemoryRepo({ load: () => null, save: (v) => saved.push(v) });
    await repo.init();
    await repo.addFocusSession(session);
    await repo.addFocusSession({ ...session, minutes: 99 }); // retry with the same id must not double count
    expect(await repo.listFocusSessions()).toEqual([session]);
    await repo.saveThought({ id: 'p1', text: 'Email Sam', createdAt: '2026-12-22T09:00:00Z' });
    await repo.saveThought({ id: 'p2', text: 'Buy milk', createdAt: '2026-12-22T09:05:00Z' });
    await repo.deleteThought('p1', new Date());
    expect((await repo.listThoughts()).map((t) => t.id)).toEqual(['p2']);

    const again = createMemoryRepo({ load: () => saved[saved.length - 1] ?? null, save: () => {} });
    await again.init();
    expect(await again.listFocusSessions()).toEqual([session]);
    expect((await again.listThoughts()).map((t) => t.id)).toEqual(['p2']);
  });
});

function sqliteDriver(db: DatabaseSync): SqlDriver {
  return {
    exec: async (sql) => { db.exec(sql); },
    run: async (sql, params = []) => { db.prepare(sql).run(...params); },
    all: async <T,>(sql: string, params: ReadonlyArray<string | number | null> = []) => db.prepare(sql).all(...params) as T[],
  };
}

describe('sql repo', () => {
  it('stores sessions and thoughts', async () => {
    const repo = createSqlRepo(sqliteDriver(new DatabaseSync(':memory:')));
    await repo.init();
    await repo.addFocusSession(session);
    await repo.addFocusSession({ ...session, minutes: 99 });
    expect(await repo.listFocusSessions()).toEqual([session]);
    await repo.saveThought({ id: 'p1', text: 'Email Sam', createdAt: '2026-12-22T09:00:00Z' });
    await repo.saveThought({ id: 'p1', text: 'Email Sam today', createdAt: '2026-12-22T09:00:00Z' });
    expect(await repo.listThoughts()).toEqual([{ id: 'p1', text: 'Email Sam today', createdAt: '2026-12-22T09:00:00Z' }]);
    await repo.deleteThought('p1', new Date());
    expect(await repo.listThoughts()).toEqual([]);
  });

  it('upgrades a v3 database to v4 and keeps its tasks', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec(SCHEMA_V1); db.exec(SCHEMA_V2); db.exec(SCHEMA_V3); db.exec('pragma user_version = 3');
    const repo = createSqlRepo(sqliteDriver(db));
    await repo.init();
    expect((db.prepare('pragma user_version').get() as { user_version: number }).user_version).toBe(7);
    await repo.addFocusSession(session);
    expect(await repo.listFocusSessions()).toHaveLength(1);
  });
});

describe('interruptions', () => {
  const at = (s: number) => new Date(Date.UTC(2026, 11, 21, 9, 0, s));
  it('counts each pause and keeps the count with the session', async () => {
    let run = startRun('Pitch', 't1', 15, at(0));
    run = resumeRun(pauseRun(run, at(60)), at(90));
    run = resumeRun(pauseRun(pauseRun(run, at(120)), at(130)), at(140));
    expect(run.pauses).toBe(2);
    const session = finishRun(run, at(600), 'x')!;
    expect(session.interruptions).toBe(2);
  });
});
