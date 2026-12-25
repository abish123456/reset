import { describe, expect, it } from 'vitest';
import { allEntries, entriesFor, planVsTracked, projectStats, runSeconds, workKey, workMonth, workStatus, workTasks, workWeek, type TimeEntry, type WorkQuery } from './work';
import type { Task } from './types';

const task = (id: string, projectId: string | null = null): Task => ({
  id, title: `Task ${id}`, projectId, status: 'progress', big: false, essential: false, estimateMin: null, minimumVersion: null,
  dueDate: null, startTime: null, workedSec: 0, missed: false, doneMinimum: false, parked: false, createdAt: '', completedAt: null, updatedAt: '',
});
let n = 0;
const id = () => `e${++n}`;
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
const run = (d: number, h: number, m = 0) => ({ taskId: 'a', startedAt: at(d, h, m).toISOString() });
const entry = (d: number, seconds: number, taskId = 'a', projectId: string | null = null): TimeEntry =>
  ({ id: id(), taskId, title: `Task ${taskId}`, projectId, startedAt: at(d, 10).toISOString(), seconds });

describe('one stretch of work', () => {
  it('keeps the time and the task it was for', () => {
    expect(entriesFor(run(21, 9), task('a', 'p'), at(21, 10, 30), id)).toMatchObject([{ taskId: 'a', projectId: 'p', title: 'Task a', seconds: 5400 }]);
  });
  it('ignores a mistaken tap', () => expect(entriesFor(run(21, 9), task('a'), new Date(at(21, 9).getTime() + 59_000), id)).toEqual([]));
  it('gives each day its share when it runs past midnight', () => {
    expect(entriesFor(run(21, 23), task('a'), at(22, 1, 30), id).map((e) => e.seconds)).toEqual([3600, 5400]);
  });
  it('counts from the start time, never below zero', () => {
    expect(runSeconds(run(21, 9), at(21, 9, 5))).toBe(300);
    expect(runSeconds(run(21, 9), at(21, 8))).toBe(0);
    expect(runSeconds(null, at(21, 9))).toBe(0);
  });
});

describe('saved records', () => {
  it('reads them back oldest first and skips removed ones', () => {
    const later = entry(22, 120);
    const sooner = entry(21, 60);
    const out = allEntries({ [workKey('2026-12-22', later.id)]: later, [workKey('2026-12-21', sooner.id)]: sooner, [workKey('2026-12-21', 'x')]: null, other: 1 });
    expect(out.map((e) => e.id)).toEqual([sooner.id, later.id]);
  });
});

describe('the week', () => {
  const projects = [{ id: 'p', name: 'Website', goal: '' }];
  it('adds up by day, project and task, Monday to Sunday', () => {
    // 21 December 2026 is a Monday.
    const w = workWeek([entry(21, 3600), entry(23, 1800, 'b'), entry(20, 999), entry(28, 999)], [task('a', 'p'), task('b')], projects, '2026-12-25');
    expect(w.from).toBe('2026-12-21');
    expect(w.days.map((d) => d.seconds)).toEqual([3600, 0, 1800, 0, 0, 0, 0]);
    expect(w.total).toBe(5400);
    expect(w.projects).toEqual([{ id: 'p', name: 'Website', seconds: 3600 }, { id: null, name: 'No project', seconds: 1800 }]);
    expect(w.tasks.map((t) => t.name)).toEqual(['Task a', 'Task b']);
  });
  it('follows the task to its new project, and copes with a removed project or task', () => {
    const moved = workWeek([entry(21, 60, 'a', null)], [task('a', 'p')], projects, '2026-12-21');
    expect(moved.projects[0]!.name).toBe('Website');
    const gone = workWeek([entry(21, 60, 'z', 'p')], [], [], '2026-12-21');
    expect(gone.projects).toEqual([{ id: null, name: 'No project', seconds: 60 }]);
    expect(gone.tasks[0]!.name).toBe('Task z');
  });
  it('includes the timer that is running', () => {
    expect(workWeek([], [task('a')], [], '2026-12-21', run(21, 9), at(21, 10)).total).toBe(3600);
  });
});

const today = '2026-12-23';
const t = (id: string, over: Partial<Task> = {}): Task => ({ ...task(id), status: 'pending', dueDate: today, createdAt: `2026-12-01T00:00:0${id.length}Z`, ...over });
const projects = [{ id: 'p', name: 'App', goal: '' }];
const any: WorkQuery = { filter: 'all', project: 'any', search: '' };

describe('the Work view', () => {
  const tasks = [
    t('new'), t('started', { workedSec: 600, status: 'paused' }), t('running', { status: 'progress' }),
    t('old', { status: 'done', completedAt: '2026-12-20T10:00:00Z', projectId: 'p' }), t('fresh', { status: 'done', completedAt: '2026-12-22T10:00:00Z' }),
    t('aside', { parked: true }),
    t('habit', { seriesId: 's', status: 'done', completedAt: '2026-12-22T10:00:00Z' }),
    t('missed habit', { seriesId: 's', dueDate: '2026-12-20', repeat: { kind: 'daily' } as never }),
  ];
  const now = { taskId: 'running', startedAt: at(23, 9).toISOString() };

  it('works out how each task stands', () => {
    expect(tasks.slice(0, 5).map((x) => workStatus(x, now))).toEqual(['pending', 'paused', 'progress', 'done', 'done']);
    // Stopped with "don't count this time": nothing was kept, so it has not been started.
    expect(workStatus(t('x', { status: 'paused' }), null)).toBe('pending');
  });

  it('counts each kind, leaving out habit copies nobody timed', () => {
    expect(workTasks(tasks, projects, now, today, any).counts).toEqual({ all: 5, pending: 1, progress: 1, paused: 1, done: 2, parked: 1 });
  });

  it('lists what is open with the running task first, then finished ones newest first', () => {
    const view = workTasks(tasks, projects, now, today, any);
    expect(view.list.map((x) => x.id)).toEqual(['running', 'started', 'new', 'fresh', 'old']);
    expect(view.done.map((x) => x.id)).toEqual(['fresh', 'old']);
    expect(workTasks(tasks, projects, now, today, { ...any, filter: 'parked' }).list.map((x) => x.id)).toEqual(['aside']);
    expect(workTasks(tasks, projects, now, today, { ...any, filter: 'paused' }).list.map((x) => x.id)).toEqual(['started']);
  });

  it('narrows by project and by words, counts included', () => {
    expect(workTasks(tasks, projects, now, today, { ...any, project: 'p', filter: 'done' }).list.map((x) => x.id)).toEqual(['old']);
    expect(workTasks(tasks, projects, now, today, { ...any, project: null }).counts.done).toBe(1);
    expect(workTasks(tasks, projects, now, today, { ...any, search: ' START ' }).list.map((x) => x.id)).toEqual(['started']);
    // A removed project leaves its tasks in none.
    expect(workTasks(tasks, [], now, today, { ...any, project: null, filter: 'done' }).list.map((x) => x.id)).toEqual(['fresh', 'old']);
  });

  it('says how far a project is, leaving parked tasks out', () => {
    const mine = [t('a', { projectId: 'p', status: 'done' }), t('b', { projectId: 'p' }), t('c', { projectId: 'p' }), t('d', { projectId: 'p', parked: true })];
    expect(projectStats('p', mine, today)).toEqual({ done: 1, open: 2, pct: 33 });
    expect(projectStats('none', mine, today)).toEqual({ done: 0, open: 0, pct: 0 });
  });

  it('compares planned time with time on the same tasks', () => {
    const mine = [
      t('a', { estimateMin: 60 }), t('b', { estimateMin: 30, dueDate: '2026-12-24' }), t('c'),
      t('later', { estimateMin: 45, dueDate: '2027-01-05' }), t('h', { estimateMin: 20, seriesId: 's' }),
    ];
    const week = workWeek([entry(22, 1800, 'a'), entry(22, 900, 'c')], mine, [], today);
    expect(planVsTracked(week, mine)).toEqual({ tasks: 2, plannedMin: 90, trackedSec: 1800 });
    expect(week.tasks.map((s) => s.projectId)).toEqual([null, null]);
  });
});

describe('a month of work', () => {
  it('adds up the month by week, leaving other months out', () => {
    const nov = { ...entry(1, 500), id: 'old', startedAt: new Date(2026, 10, 30, 9).toISOString() };
    const m = workMonth([nov, entry(1, 600), entry(7, 60), entry(21, 3600, 'b')], [task('a'), task('b')], [], '2026-12');
    expect(m.days).toHaveLength(31);
    expect(m.total).toBe(4260);
    expect(m.weeks.map((w) => [w.from.slice(8), w.to.slice(8), w.seconds])).toEqual([
      ['01', '06', 600], ['07', '13', 60], ['14', '20', 0], ['21', '27', 3600], ['28', '31', 0],
    ]);
    expect(m.tasks.map((t) => t.id)).toEqual(['b', 'a']);
  });
});
