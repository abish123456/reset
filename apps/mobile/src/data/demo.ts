import type { Task } from '@reset/core';
import * as Crypto from 'expo-crypto';

const iso = (d: Date) => d.toISOString();

/** Dev-only sample tasks (dates are relative to today) so a first run looks alive. Never shipped to real users. */
export function demoTasks(now: Date): Task[] {
  const day = (offset: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const base = {
    projectId: null, big: false, essential: false, estimateMin: null, minimumVersion: null, dueDate: null,
    workedSec: 0, missed: false, doneMinimum: false, startTime: null, parked: false, completedAt: null, createdAt: iso(now), updatedAt: iso(now), status: 'pending',
  } as const;
  return [
    { ...base, id: Crypto.randomUUID(), title: 'Send invoice to Ravi', status: 'done', big: true, essential: true, completedAt: iso(now) },
    { ...base, id: Crypto.randomUUID(), title: 'Finish the pitch draft', big: true, essential: true, estimateMin: 25, dueDate: day(-2), minimumVersion: 'Write the intro paragraph' },
    { ...base, id: Crypto.randomUUID(), title: 'Book dentist appointment', big: true, estimateMin: 5, minimumVersion: 'Find the clinic number' },
    { ...base, id: Crypto.randomUUID(), title: 'Evening walk', estimateMin: 45, missed: true },
    { ...base, id: Crypto.randomUUID(), title: 'Afternoon water', missed: true },
  ];
}
