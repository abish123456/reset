import {
  applySkip, complete, extendRun, finishRun, focusMinutesOn, localDay, missedToday, moveToTomorrow, park, pauseRun, pickWhatNow, planCloseDay, reopen, resumeRun, schedule, scorecard, setEssential, skipAhead, splitTasks, startRun, topReason, unpark, unschedule,
  type CloseDayInput, type DayRecord, type FocusRun, type FocusSession, type ParkedThought, type Repo, type Scorecard, type SkipChoice, type SkipReason, type SkipRecord, type Task, type TaskLists,
} from '@reset/core';
import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { demoTasks } from './demo';
import { openRepo } from './db';

export const WATER_GOAL = 8;

interface NewTask {
  title: string;
  big?: boolean;
  essential?: boolean;
  estimateMin?: number | null;
  /** YYYY-MM-DD. Defaults to today. */
  dueDate?: string | null;
}

interface Store {
  ready: boolean;
  error: string | null;
  tasks: Task[];
  lists: TaskLists;
  skips: SkipRecord[];
  top: ReturnType<typeof topReason>;
  today: string;
  badDay: boolean;
  water: number;
  /** The task "What now" suggests, honouring "Show another". */
  whatNow: Task | null;
  missed: Task[];
  /** Today's numbers for the Daily Reset. */
  scorecard: Scorecard;
  /** Set once the day has been closed. */
  dayRecord: DayRecord | null;
  /** Move, park or drop what is still open, set tomorrow's Big 3 and mark the day closed. */
  closeDay(input: CloseDayInput): Promise<void>;
  addTask(input: NewTask): Promise<void>;
  toggleDone(id: string): Promise<void>;
  startTask(id: string): Promise<void>;
  /** Essential tasks stay on screen in Bad Day Mode. */
  toggleEssential(id: string): Promise<void>;
  /** Put a task on today's timeline. "startTime" is 24-hour HH:MM. */
  scheduleTask(id: string, startTime: string, durationMin: number): Promise<void>;
  unscheduleTask(id: string): Promise<void>;
  moveToTomorrow(id: string): Promise<void>;
  park(id: string): Promise<void>;
  unpark(id: string): Promise<void>;
  /** Record why a task was skipped, then either count the smallest version or move it to tomorrow. */
  skipTask(id: string, reason: SkipReason, choice: SkipChoice): Promise<void>;
  showAnother(): void;
  setBadDay(on: boolean): Promise<void>;
  addWater(glasses?: number): Promise<void>;
  /** The session in progress, if any. It keeps counting while the app is closed. */
  focusRun: FocusRun | null;
  focusSessions: FocusSession[];
  /** Minutes of focus logged today. */
  focusToday: number;
  thoughts: ParkedThought[];
  startFocus(title: string, taskId: string | null, minutes: number): Promise<void>;
  /** Pause if running, resume if paused. */
  togglePauseFocus(): Promise<void>;
  /** "Keep going": five more minutes. */
  keepGoing(): Promise<void>;
  /** Demo only: jump one minute ahead. */
  skipAheadFocus(): Promise<void>;
  /** Log the time and close the session. Returns the minutes logged (0 if it was too short to count). */
  finishFocus(): Promise<number>;
  parkThought(text: string): Promise<void>;
  deleteThought(id: string): Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside <StoreProvider>');
  return s;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const repo = useRef<Repo | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [skips, setSkips] = useState<SkipRecord[]>([]);
  const [badDay, setBadDayState] = useState(false);
  const [water, setWater] = useState(0);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [dayRecord, setDayRecord] = useState<DayRecord | null>(null);
  const [focusRun, setFocusRun] = useState<FocusRun | null>(null);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [thoughts, setThoughts] = useState<ParkedThought[]>([]);
  const today = localDay(new Date());

  useEffect(() => {
    (async () => {
      try {
        const r = await openRepo();
        repo.current = r;
        if (__DEV__ && !(await r.getSetting<boolean>('demoSeeded')) && (await r.listTasks()).length === 0) {
          for (const t of demoTasks(new Date())) await r.saveTask(t);
          await r.setSetting('demoSeeded', true);
        }
        setTasks(await r.listTasks());
        setSkips(await r.listSkips());
        setBadDayState((await r.getSetting<boolean>(`badDay:${today}`)) ?? false);
        setWater((await r.getSetting<number>(`water:${today}`)) ?? 0);
        setDayRecord((await r.getSetting<DayRecord>(`reset:${today}`)) ?? null);
        setFocusRun((await r.getSetting<FocusRun>('focus.active')) ?? null);
        setFocusSessions(await r.listFocusSessions());
        setThoughts(await r.listThoughts());
        setReady(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [today]);

  const persist = useCallback(async (next: Task) => {
    await repo.current!.saveTask(next);
    setTasks((ts) => (ts.some((t) => t.id === next.id) ? ts.map((t) => (t.id === next.id ? next : t)) : [...ts, next]));
  }, []);

  const store = useMemo<Store>(() => {
    const candidates = tasks.filter((t) => !skipped.includes(t.id));
    const whatNow = pickWhatNow(candidates, { badDay, today }) ?? (skipped.length ? pickWhatNow(tasks, { badDay, today }) : null);
    const find = (id: string) => tasks.find((x) => x.id === id);
    const apply = async (id: string, fn: (t: Task, now: Date) => Task) => {
      const t = find(id);
      if (t) await persist(fn(t, new Date()));
    };
    return {
      ready, error, tasks, skips, today, badDay, water, whatNow, focusRun, focusSessions, thoughts,
      focusToday: focusMinutesOn(focusSessions, today),
      lists: splitTasks(tasks, today),
      top: topReason(skips),
      missed: missedToday(tasks),
      scorecard: scorecard(tasks, skips, today),
      dayRecord,
      async addTask({ title, big = false, essential = false, estimateMin = null, dueDate }) {
        const t = title.trim();
        if (!t) return;
        const now = new Date().toISOString();
        await persist({
          id: Crypto.randomUUID(), title: t, projectId: null, status: 'pending', big, essential, estimateMin,
          minimumVersion: null, dueDate: dueDate === undefined ? today : dueDate, workedSec: 0, missed: false, doneMinimum: false, startTime: null, parked: false,
          createdAt: now, completedAt: null, updatedAt: now,
        });
      },
      toggleDone: (id) => apply(id, (t, now) => (t.status === 'done' ? reopen(t, now) : complete(t, now))),
      startTask: (id) => apply(id, (t, now) => ({ ...t, status: 'progress', updatedAt: now.toISOString() })),
      scheduleTask: (id, startTime, durationMin) => apply(id, (t, now) => schedule(t, startTime, durationMin, today, now)),
      unscheduleTask: (id) => apply(id, (t, now) => unschedule(t, now)),
      toggleEssential: (id) => apply(id, (t, now) => setEssential(t, !t.essential, now)),
      moveToTomorrow: (id) => apply(id, (t, now) => moveToTomorrow(t, today, now)),
      park: (id) => apply(id, (t, now) => park(t, now)),
      unpark: (id) => apply(id, (t, now) => unpark(t, today, now)),
      async skipTask(id, reason, choice) {
        const t = find(id);
        if (!t) return;
        const out = applySkip(t, reason, choice, { today, now: new Date(), recordId: Crypto.randomUUID() });
        await repo.current!.addSkip(out.record);
        setSkips((s) => [...s, out.record]);
        await persist(out.task);
      },
      showAnother() {
        if (whatNow) setSkipped((s) => [...s, whatNow.id]);
      },
      async setBadDay(on) {
        // Per day: Bad Day Mode switches itself off tomorrow, so nobody is stuck in it by accident.
        await repo.current!.setSetting(`badDay:${today}`, on);
        setBadDayState(on);
        setSkipped([]);
      },
      async closeDay(input) {
        const r = repo.current!;
        const now = new Date();
        const plan = planCloseDay(tasks, input, { today, now, newId: () => Crypto.randomUUID() });
        for (const t of plan.save) await r.saveTask(t);
        for (const id of plan.drop) await r.deleteTask(id, now);
        await r.setSetting(`reset:${today}`, plan.record);
        const byId = new Map(plan.save.map((t) => [t.id, t]));
        setTasks((ts) => {
          const kept = ts.filter((t) => !plan.drop.includes(t.id)).map((t) => byId.get(t.id) ?? t);
          return [...kept, ...plan.save.filter((t) => !ts.some((x) => x.id === t.id))];
        });
        setDayRecord(plan.record);
      },
      async startFocus(title, taskId, minutes) {
        const run = startRun(title, taskId, minutes, new Date());
        await repo.current!.setSetting('focus.active', run);
        setFocusRun(run);
      },
      async togglePauseFocus() {
        if (!focusRun) return;
        const now = new Date();
        const next = focusRun.pausedAt ? resumeRun(focusRun, now) : pauseRun(focusRun, now);
        await repo.current!.setSetting('focus.active', next);
        setFocusRun(next);
      },
      async keepGoing() {
        if (!focusRun) return;
        const next = extendRun(focusRun, new Date());
        await repo.current!.setSetting('focus.active', next);
        setFocusRun(next);
      },
      async skipAheadFocus() {
        if (!focusRun) return;
        const next = skipAhead(focusRun, 60);
        await repo.current!.setSetting('focus.active', next);
        setFocusRun(next);
      },
      async finishFocus() {
        if (!focusRun) return 0;
        const now = new Date();
        const session = finishRun(focusRun, now, Crypto.randomUUID());
        await repo.current!.setSetting('focus.active', null);
        setFocusRun(null);
        if (!session) return 0;
        await repo.current!.addFocusSession(session);
        setFocusSessions((s) => [...s, session]);
        // The time counts towards the task too, so the Today timeline can show real lengths.
        const t = session.taskId ? find(session.taskId) : undefined;
        if (t) await persist({ ...t, workedSec: t.workedSec + session.minutes * 60, updatedAt: now.toISOString() });
        return session.minutes;
      },
      async parkThought(text) {
        const v = text.trim();
        if (!v) return;
        const thought = { id: Crypto.randomUUID(), text: v, createdAt: new Date().toISOString() };
        await repo.current!.saveThought(thought);
        setThoughts((ts) => [...ts, thought]);
      },
      async deleteThought(id) {
        await repo.current!.deleteThought(id, new Date());
        setThoughts((ts) => ts.filter((t) => t.id !== id));
      },
      async addWater(glasses = 1) {
        const next = Math.min(WATER_GOAL, water + Math.max(1, glasses));
        await repo.current!.setSetting(`water:${today}`, next);
        setWater(next);
      },
    };
  }, [ready, error, tasks, skips, today, badDay, water, skipped, dayRecord, focusRun, focusSessions, thoughts, persist]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

