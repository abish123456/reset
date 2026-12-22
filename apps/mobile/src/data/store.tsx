import { localDay, missedToday, pickWhatNow, type Repo, type Task } from '@reset/core';
import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { demoTasks } from './demo';
import { openRepo } from './db';

export const WATER_GOAL = 8;

interface NewTask {
  title: string;
  big?: boolean;
  estimateMin?: number | null;
}

interface Store {
  ready: boolean;
  error: string | null;
  tasks: Task[];
  today: string;
  badDay: boolean;
  water: number;
  /** The task "What now" suggests, honouring "Show another". */
  whatNow: Task | null;
  missed: Task[];
  addTask(input: NewTask): Promise<void>;
  toggleDone(id: string): Promise<void>;
  startTask(id: string): Promise<void>;
  showAnother(): void;
  setBadDay(on: boolean): Promise<void>;
  addWater(): Promise<void>;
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
  const [badDay, setBadDayState] = useState(false);
  const [water, setWater] = useState(0);
  const [skipped, setSkipped] = useState<string[]>([]);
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
        setBadDayState((await r.getSetting<boolean>('badDay')) ?? false);
        setWater((await r.getSetting<number>(`water:${today}`)) ?? 0);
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
    const nowIso = () => new Date().toISOString();
    return {
      ready, error, tasks, today, badDay, water, whatNow,
      missed: missedToday(tasks),
      async addTask({ title, big = false, estimateMin = null }) {
        const t = title.trim();
        if (!t) return;
        const now = nowIso();
        await persist({
          id: Crypto.randomUUID(), title: t, projectId: null, status: 'pending', big, essential: false, estimateMin,
          minimumVersion: null, dueDate: today, workedSec: 0, missed: false, parked: false,
          createdAt: now, completedAt: null, updatedAt: now,
        });
      },
      async toggleDone(id) {
        const t = tasks.find((x) => x.id === id);
        if (!t) return;
        const done = t.status === 'done';
        await persist({ ...t, status: done ? 'pending' : 'done', missed: false, completedAt: done ? null : nowIso(), updatedAt: nowIso() });
      },
      async startTask(id) {
        const t = tasks.find((x) => x.id === id);
        if (t) await persist({ ...t, status: 'progress', updatedAt: nowIso() });
      },
      showAnother() {
        if (whatNow) setSkipped((s) => [...s, whatNow.id]);
      },
      async setBadDay(on) {
        await repo.current!.setSetting('badDay', on);
        setBadDayState(on);
        setSkipped([]);
      },
      async addWater() {
        const next = Math.min(WATER_GOAL, water + 1);
        await repo.current!.setSetting(`water:${today}`, next);
        setWater(next);
      },
    };
  }, [ready, error, tasks, today, badDay, water, skipped, persist]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
