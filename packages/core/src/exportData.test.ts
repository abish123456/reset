import { describe, expect, it } from 'vitest';
import { backupFilename, backupJson, buildBackup, buildCsv, csvCell, csvFilename, toCsv, type AllData, type Task } from './index';

const task = (o: Partial<Task> & { id: string }): Task => ({
  title: o.id, projectId: null, status: 'pending', big: false, essential: false, estimateMin: null,
  minimumVersion: null, dueDate: null, startTime: null, workedSec: 0, missed: false, doneMinimum: false, parked: false,
  createdAt: '2026-12-21T08:00:00Z', completedAt: null, updatedAt: '2026-12-21T08:00:00Z', ...o,
});
const empty: AllData = { tasks: [], skips: [], focus: [], thoughts: [], expenses: [], pauses: [], settings: {} };
const now = new Date(2026, 11, 22, 15, 0);

describe('csv cells', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
    expect(csvCell('plain')).toBe('plain');
  });
  it('writes empty, numbers and booleans plainly', () => {
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
    expect(csvCell(0)).toBe('0');
    expect(csvCell(-5)).toBe('-5');
    expect(csvCell(true)).toBe('yes');
    expect(csvCell(false)).toBe('no');
  });
  it('defuses text a spreadsheet would run as a formula', () => {
    expect(csvCell('=SUM(A1:A9)')).toBe("'=SUM(A1:A9)");
    expect(csvCell('+91 98765')).toBe("'+91 98765");
    expect(csvCell('-cash')).toBe("'-cash");
    expect(csvCell('@home')).toBe("'@home");
    expect(csvCell('=1,2')).toBe('"\'=1,2"');
  });
  it('joins rows with CRLF and ends with a line break', () => {
    expect(toCsv(['a', 'b'], [[1, 'x'], [2, 'y']])).toBe('a,b\r\n1,x\r\n2,y\r\n');
  });
});

describe('csv exports', () => {
  it('writes a header only when there is nothing', () => {
    expect(buildCsv('expenses', empty)).toBe('date,title,amount_inr,category,paid_with\r\n');
  });
  it('tasks: keeps every row, converts worked seconds to minutes, escapes titles', () => {
    const csv = buildCsv('tasks', { ...empty, tasks: [task({ id: 'a', title: 'Pay rent, then call', workedSec: 5400, big: true, dueDate: '2026-12-22' })] });
    const [head, row] = csv.trim().split('\r\n');
    expect(head?.split(',')).toHaveLength(14);
    expect(row).toContain('"Pay rent, then call"');
    expect(row).toContain(',90,yes,');
  });
  it('expenses: sorted by date, amounts stay numbers', () => {
    const csv = buildCsv('expenses', { ...empty, expenses: [
      { id: '2', title: 'Lunch', category: 'Food and drink', pay: 'UPI', amount: 450, day: '2026-12-22', createdAt: '2026-12-22T07:00:00Z' },
      { id: '1', title: 'Chai', category: 'Food and drink', pay: 'Cash', amount: 20, day: '2026-12-21', createdAt: '2026-12-21T05:00:00Z' },
    ] });
    expect(csv.trim().split('\r\n').slice(1)).toEqual(['2026-12-21,Chai,20,Food and drink,Cash', '2026-12-22,Lunch,450,Food and drink,UPI']);
  });
  it('skips: names the task, and leaves it blank for a skip with no task or a removed one', () => {
    const csv = buildCsv('skips', { ...empty, tasks: [task({ id: 'a', title: 'Stretch' })], skips: [
      { id: 's1', taskId: 'a', reason: 'Tired', createdAt: '2026-12-22T08:00:00Z' },
      { id: 's2', taskId: null, reason: 'Busy', createdAt: '2026-12-22T09:00:00Z' },
      { id: 's3', taskId: 'gone', reason: 'Forgot', createdAt: '2026-12-22T10:00:00Z' },
    ] });
    const rows = csv.trim().split('\r\n').slice(1).map((r) => r.split(','));
    expect(rows.map((r) => [r[2], r[3]])).toEqual([['Stretch', 'Tired'], ['', 'Busy'], ['', 'Forgot']]);
  });
  it('focus: one row per session', () => {
    const csv = buildCsv('focus', { ...empty, focus: [{ id: 'f', taskId: null, title: 'Pitch', minutes: 25, startedAt: '2026-12-22T04:30:00Z' }] });
    expect(csv.trim().split('\r\n')).toHaveLength(2);
    expect(csv).toContain(',25,Pitch');
  });
});

describe('full backup', () => {
  const data: AllData = {
    ...empty,
    tasks: [task({ id: 'a' }), task({ id: 'b', parked: true })],
    expenses: [{ id: 'e', title: 'Chai', category: 'Food and drink', pay: 'Cash', amount: 20, day: '2026-12-22', createdAt: '2026-12-22T07:00:00Z' }],
    settings: { 'money.settings': { dailyLimit: 500 }, 'water:2026-12-22': 3, 'notif.plan': [{ id: 'x' }], 'focus.active': { running: true } },
  };
  it('has the app name, version, time and counts', () => {
    const b = buildBackup(data, now);
    expect(b).toMatchObject({ app: 'RE:SET', backupVersion: 1, exportedAt: now.toISOString() });
    expect(b.counts).toEqual({ tasks: 2, skips: 0, focusSessions: 0, parkedThoughts: 0, expenses: 1, purchasePauses: 0 });
  });
  it('keeps parked tasks and your settings, but not what the app rebuilds or what is running now', () => {
    const b = buildBackup(data, now);
    expect(b.tasks.map((t) => t.id)).toEqual(['a', 'b']);
    expect(Object.keys(b.settings).sort()).toEqual(['money.settings', 'water:2026-12-22']);
  });
  it('round-trips through JSON without losing anything', () => {
    const b = buildBackup(data, now);
    expect(JSON.parse(backupJson(b))).toEqual(b);
  });
  it('names files by local date', () => {
    expect(backupFilename(now)).toBe('reset-backup-2026-12-22.json');
    expect(csvFilename('expenses', now)).toBe('reset-expenses-2026-12-22.csv');
  });
});
