import type { Task } from '@reset/core';

const base = {
  projectId: null, big: false, essential: false, estimateMin: null, minimumVersion: null, dueDate: null,
  workedSec: 0, missed: false, parked: false, completedAt: null,
  createdAt: '2026-12-20T08:00:00Z', updatedAt: '2026-12-20T08:00:00Z',
} as const;

/** Demo tasks from the prototype, so the first run looks alive. Replaced by local storage in M1. */
export const seedTasks: Task[] = [
  { ...base, id: 't1', title: 'Send invoice to Ravi', status: 'done', big: true, essential: true, completedAt: '2026-12-21T05:10:00Z' },
  { ...base, id: 't2', title: 'Finish the pitch draft', status: 'paused', big: true, essential: true, estimateMin: 25, dueDate: '2026-12-19', minimumVersion: 'Write the intro paragraph' },
  { ...base, id: 't3', title: 'Book dentist appointment', status: 'pending', big: true, estimateMin: 5, minimumVersion: 'Find the clinic number' },
  { ...base, id: 't4', title: 'Evening walk', status: 'pending', estimateMin: 45, missed: true },
];
