import type { AttendanceStatus } from './types';

/** Leave and half-days protect streaks: reminders rest and nothing counts as missed. */
export function pausesReminders(status: AttendanceStatus | undefined): boolean {
  return status === 'leave';
}

export function protectsStreak(status: AttendanceStatus | undefined): boolean {
  return status === 'leave' || status === 'half-day';
}

export interface AttendanceSummary {
  office: number;
  wfh: number;
  leave: number;
  halfDay: number;
}

export function summarizeAttendance(entries: Record<string, AttendanceStatus>): AttendanceSummary {
  const out: AttendanceSummary = { office: 0, wfh: 0, leave: 0, halfDay: 0 };
  for (const v of Object.values(entries)) {
    if (v === 'office') out.office++;
    else if (v === 'wfh') out.wfh++;
    else if (v === 'leave') out.leave++;
    else out.halfDay++;
  }
  return out;
}

/** Current streak of consecutive days with at least one completed routine, skipping protected days. */
export function streak(
  doneDays: ReadonlySet<string>,
  attendance: Record<string, AttendanceStatus>,
  today: string,
): number {
  let count = 0;
  const d = new Date(today + 'T00:00:00Z');
  for (let i = 0; i < 366; i++) {
    const key = d.toISOString().slice(0, 10);
    if (doneDays.has(key)) count++;
    else if (protectsStreak(attendance[key])) {
      /* protected: neither extends nor breaks the streak */
    } else if (i === 0) {
      /* today may still be in progress */
    } else break;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return count;
}
