import { describe, expect, it } from 'vitest';
import { allEntries, entriesFor, runSeconds, workKey, workWeek, type TimeEntry } from './work';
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
