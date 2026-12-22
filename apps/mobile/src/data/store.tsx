import {
  type AccountState, type SignInResult, type SignUpResult,
  createSyncer, type AuthUser, type Syncer, type SyncStatus,
  focusGoals, needsOnboarding, planOnboarding, skippedProfile, type Nudge, type OnboardingProfile,
  authOutcome, mergeLockSettings, shouldLockOnReturn, type AuthOutcome, type LockSettings,
  backupFilename, backupJson, buildBackup, buildCsv, csvFilename, type AllData, type CsvKind,
  addDays, finishWeekly, planFreshStart, quietDays, shouldOfferFreshStart, weekSummary, weekStart, weeklyActive, weeklyDue,
  addToGoal, hasGoal, applySkip, buyPause, complete, extendRun, mergeMoneySettings, newExpense, pauseReminders, savePause, setPauseTag, skipPause, spentOn, spentThisWeek, startPause, keptThisMonth, waitingPauses, finishRun, flushDue, focusMinutesOn, leftSec, localDay, markAllRead, markRead, mergeSettings, overdueIds, planNotifications, snoozeNotification, unreadCount, upsertMissedSummary, missedToday, moveToTomorrow, park, pauseRun, pickWhatNow, planCloseDay, reopen, resumeRun, schedule, scorecard, setEssential, skipAhead, splitTasks, startRun, topReason, unpark, unschedule,
  type WeekSummary, type WeeklyChange, type WeeklyRecord,
  type CloseDayInput, type DayRecord, type Expense, type ExpenseCategory, type MoneySettings, type PauseTag, type PayMethod, type PurchasePause, type FocusRun, type FocusSession, type InboxItem, type NotificationSettings, type ParkedThought, type PlannedNotification, type Repo, type Scorecard, type SkipChoice, type SkipReason, type SkipRecord, type Task, type TaskLists,
} from '@reset/core';
import * as Crypto from 'expo-crypto';
import { AppState } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { authService } from './authService';
import { openRepo } from './db';
import * as notify from './notify';
import * as deviceAuth from './deviceAuth';
import { transportFor } from './syncTransport';
import { saveTextFile } from './saveFile';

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
  notifSettings: NotificationSettings;
  setNotifSettings(patch: Partial<NotificationSettings>): Promise<void>;
  /** YYYY-MM-DD days with no reminders and nothing counted as missed. */
  leaveDays: string[];
  setLeaveDay(day: string, on: boolean): Promise<void>;
  inbox: InboxItem[];
  unread: number;
  markNotifRead(id: string): Promise<void>;
  markAllNotifsRead(): Promise<void>;
  /** 'unsupported' in a browser, where reminders only appear in the inbox. */
  permission: notify.Permission;
  askPermission(): Promise<void>;
  /** Phones: a real notification in a few seconds. Browsers: an inbox entry. */
  sendTestNotification(): Promise<'sent' | 'inbox' | 'denied'>;
  /** Remind me about this task again in 10 minutes. */
  snoozeTask(id: string): Promise<void>;
  expenses: Expense[];
  spentToday: number;
  spentWeek: number;
  money: MoneySettings;
  setMoney(patch: Partial<MoneySettings>): Promise<void>;
  addExpense(input: { title: string; amount: number; category: ExpenseCategory; pay: PayMethod }): Promise<void>;
  removeExpense(id: string): Promise<void>;
  pauses: PurchasePause[];
  /** Pauses still cooling off, soonest first. */
  waitingPauses: PurchasePause[];
  /** Money kept this month by skipping or saving paused purchases. */
  keptThisMonth: number;
  /** Put a purchase on hold for 24 hours. */
  pausePurchase(input: { title: string; amount: number; tag: PauseTag }): Promise<void>;
  setPauseTag(id: string, tag: PauseTag): Promise<void>;
  /** "skip": keep the money. "save": move it to the savings goal. "buy": only after the cooling-off, and it becomes an expense. Returns false if it was not allowed. */
  decidePause(id: string, choice: 'skip' | 'save' | 'buy'): Promise<boolean>;
  /** The last finished Weekly Reset. */
  weekly: WeeklyRecord | null;
  /** Sunday from 18:00, until this week's review is done. */
  weeklyIsDue: boolean;
  /** The change and goals picked last time, while they still apply. */
  weeklyPlan: WeeklyRecord | null;
  /** Monday to today, read fresh each time the review opens. */
  loadWeekSummary(): Promise<WeekSummary>;
  finishWeeklyReset(change: WeeklyChange | null, goals: string[]): Promise<void>;
  /** Days away when the app was opened, if long enough to offer a fresh start. Null once handled. */
  freshStartDays: number | null;
  /** How many open tasks Fresh Start would park. */
  freshStartCount: number;
  /** Park every open task (nothing is deleted) and clear missed marks. Returns how many were parked. */
  startFresh(): Promise<number>;
  dismissFreshStart(): void;
  /** True on a brand new install, until onboarding is finished or skipped. */
  onboardingNeeded: boolean;
  /** The goals picked in onboarding that can also be this week's focus. Empty if skipped. */
  profileGoals: string[];
  /** Save the starter steps the user kept, their goals and notification choice. */
  completeOnboarding(input: { goals: string[]; stepIds: string[]; nudge: Nudge }): Promise<void>;
  skipOnboarding(): Promise<void>;
  /** Optional account. The app works fully without one; signing out never removes local data. */
  account: AccountState;
  /** False when this build has no server details. */
  accountConfigured: boolean;
  signUp(email: string, password: string): Promise<SignUpResult>;
  signIn(email: string, password: string): Promise<SignInResult>;
  /** An error message, or null once signed out. */
  signOut(): Promise<string | null>;
  syncStatus: SyncStatus;
  /** Swap changes with the account now. Does nothing when signed out. */
  syncNow(): Promise<void>;
  /** After the person agreed: add what is on this phone to the account now signed in. */
  addPhoneDataToAccount(): Promise<void>;
  lock: LockSettings;
  /** Whether this device can ask for a fingerprint, face or PIN. Null until checked. */
  lockSupported: boolean | null;
  /** True while the lock screen should cover the app. */
  locked: boolean;
  /** Shows the phone's prompt. Unlocks on success, or when the phone has no screen lock to ask for. */
  unlock(): Promise<AuthOutcome>;
  /** Confirms with the phone's prompt first, so a lock you cannot open is never switched on. */
  turnOnLock(): Promise<AuthOutcome>;
  turnOffLock(): Promise<void>;
  setLockGrace(sec: number): Promise<void>;
  /** Every closed day (Daily Reset record), read from storage. Insights uses it for energy patterns. */
  loadDayRecords(): Promise<DayRecord[]>;
  /** Save everything as one JSON backup, or one table as a CSV. Returns a short message for the screen. */
  exportData(kind: 'backup' | CsvKind): Promise<string>;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside <StoreProvider>');
  return s;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const repo = useRef<Repo | null>(null);
  const syncer = useRef<Syncer | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ state: 'off' });
  const userRef = useRef<AuthUser | null>(null);
  const syncing = useRef(false);
  const syncAgain = useRef(false);
  /** Counts local changes, so a reload can tell if something was written while it was reading. */
  const changes = useRef(0);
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
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [pauses, setPauses] = useState<PurchasePause[]>([]);
  const [weekly, setWeekly] = useState<WeeklyRecord | null>(null);
  const [freshStartDays, setFreshStartDays] = useState<number | null>(null);
  const [money, setMoneyState] = useState<MoneySettings>(() => mergeMoneySettings(null));
  const [notifSettings, setNotifSettingsState] = useState<NotificationSettings>(() => mergeSettings(null));
  const [leaveDays, setLeaveDays] = useState<string[]>([]);
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const [snoozes, setSnoozes] = useState<PlannedNotification[]>([]);
  const [permission, setPermission] = useState<notify.Permission>('unsupported');
  const [tick, setTick] = useState(0);
  const [profile, setProfile] = useState<OnboardingProfile | null>(null);
  const [account, setAccount] = useState<AccountState>({ status: 'loading' });
  const [onboardingNeeded, setOnboardingNeeded] = useState(false);
  const [lock, setLockState] = useState<LockSettings>(() => mergeLockSettings(null));
  const [lockSupported, setLockSupported] = useState<boolean | null>(null);
  const [locked, setLocked] = useState(false);
  const lockRef = useRef(lock);
  lockRef.current = lock;
  const leftAt = useRef<number | null>(null);
  /** True while the phone's prompt is open, so it does not count as leaving the app. */
  const authBusy = useRef(false);
  const lockBooted = useRef(false);
  const inboxRef = useRef<InboxItem[]>([]);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const today = localDay(new Date());

  /** Read everything that can also change through sync. Re-reads if something was written meanwhile. */
  const loadData = useCallback(async (r: Repo) => {
    for (;;) {
      const before = changes.current;
      const savedTasks = await r.listTasks();
      const savedProfile = await r.getSetting<OnboardingProfile>('profile.onboarding');
      const savedSkips = await r.listSkips();
      const savedBadDay = (await r.getSetting<boolean>(`badDay:${today}`)) ?? false;
      const savedWater = (await r.getSetting<number>(`water:${today}`)) ?? 0;
      const savedDay = (await r.getSetting<DayRecord>(`reset:${today}`)) ?? null;
      const savedLeave = (await r.getSetting<string[]>('notif.leave')) ?? [];
      const savedFocus = await r.listFocusSessions();
      const savedThoughts = await r.listThoughts();
      const savedExpenses = await r.listExpenses();
      const savedPauses = await r.listPauses();
      const savedMoney = mergeMoneySettings(await r.getSetting<Partial<MoneySettings>>('money.settings'));
      const savedWeekly = (await r.getSetting<WeeklyRecord>('weekly.latest')) ?? null;
      if (changes.current !== before) continue;
      setProfile(savedProfile);
      setOnboardingNeeded(needsOnboarding(savedProfile, savedTasks.length));
      setTasks(savedTasks);
      setSkips(savedSkips);
      setBadDayState(savedBadDay);
      setWater(savedWater);
      setDayRecord(savedDay);
      setLeaveDays(savedLeave);
      setFocusSessions(savedFocus);
      setThoughts(savedThoughts);
      setExpenses(savedExpenses);
      setPauses(savedPauses);
      setMoneyState(savedMoney);
      setWeekly(savedWeekly);
      return;
    }
  }, [today]);

  useEffect(() => {
    (async () => {
      try {
        // One syncer for the life of the app: this effect runs again when the day changes.
        syncer.current ??= await createSyncer(await openRepo());
        const r = syncer.current.repo;
        repo.current = r;
        await loadData(r);
        setNotifSettingsState(mergeSettings(await r.getSetting<Partial<NotificationSettings>>('notif.settings')));
        inboxRef.current = (await r.getSetting<InboxItem[]>('notif.inbox')) ?? [];
        setInbox(inboxRef.current);
        setSnoozes((await r.getSetting<PlannedNotification[]>('notif.snoozes')) ?? []);
        setPermission(await notify.getPermission());
        setFocusRun((await r.getSetting<FocusRun>('focus.active')) ?? null);
        const savedLock = mergeLockSettings(await r.getSetting<Partial<LockSettings>>('lock.settings'));
        setLockState(savedLock);
        setLockSupported(await deviceAuth.supported());
        // Locked from the first frame, so nothing shows before the lock screen. Only at launch, not on a later reload.
        if (!lockBooted.current) { lockBooted.current = true; setLocked(savedLock.enabled); }
        // Fresh Start: read when the app was last opened before marking it opened now.
        const away = quietDays(await r.getSetting<string>('lastOpened'), today);
        await r.setSetting('lastOpened', today);
        if (shouldOfferFreshStart(away)) setFreshStartDays(away);
        setReady(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [today, loadData]);

  const userId = account.status === 'in' ? account.user.id : null;
  userRef.current = account.status === 'in' ? account.user : null;

  /** One sync at a time. A request made while one is running causes one more afterwards. */
  const syncNow = useCallback(async () => {
    const sync = syncer.current;
    if (!sync || !userRef.current) return;
    if (syncing.current) { syncAgain.current = true; return; }
    syncing.current = true;
    try {
      do {
        syncAgain.current = false;
        const user: AuthUser | null = userRef.current;
        if (!user) break;
        // Only say "syncing" when there is something to show for it, so the line does not flicker every minute.
        setSyncStatus((s) => (s.state === 'synced' && sync.info().pending === 0 ? s : { state: 'syncing' }));
        const before = sync.info().received;
        // Anything that arrived goes on screen, even if something failed afterwards.
        const showArrivals = async () => { if (sync.info().received !== before) await loadData(sync.repo); };
        try {
          const out = await sync.run(user, transportFor(user.id));
          await showArrivals();
          if (userRef.current?.id !== user.id) continue;
          if (out.kind === 'other-account') { setSyncStatus({ state: 'other-account', ownerEmail: out.ownerEmail }); break; }
          setSyncStatus({ state: 'synced', at: new Date().toISOString() });
        } catch {
          await showArrivals();
          if (userRef.current?.id !== user.id) continue;
          setSyncStatus({ state: 'error', pending: sync.info().pending });
          break;
        }
      } while (syncAgain.current);
    } finally {
      syncing.current = false;
    }
  }, [loadData]);

  // Sync on launch and sign-in, then once a minute and whenever the app comes back to the front.
  useEffect(() => {
    if (!ready || !userId) { setSyncStatus({ state: 'off' }); return; }
    void syncNow();
  }, [ready, userId, syncNow]);

  useEffect(() => {
    if (ready && tick > 0) void syncNow();
  }, [ready, tick, syncNow]);

  // Send a change a few seconds after it is made.
  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = syncer.current!.onLocalChange(() => {
      changes.current++;
      if (!userRef.current) return;
      setSyncStatus((s) => (s.state === 'other-account' ? s : { state: 'waiting', pending: syncer.current!.info().pending }));
      clearTimeout(timer);
      timer = setTimeout(() => void syncNow(), 3000);
    });
    return () => { off(); clearTimeout(timer); };
  }, [ready, syncNow]);

  // Restore a saved account on launch, then follow sign-in and sign-out. Failing to reach the server never blocks the app.
  useEffect(() => {
    let alive = true;
    void authService.init().then((u) => { if (alive) setAccount(u ? { status: 'in', user: u } : { status: 'out' }); });
    const off = authService.onChange((u) => setAccount(u ? { status: 'in', user: u } : { status: 'out' }));
    return () => { alive = false; off(); };
  }, []);

  const persist = useCallback(async (next: Task) => {
    await repo.current!.saveTask(next);
    setTasks((ts) => (ts.some((t) => t.id === next.id) ? ts.map((t) => (t.id === next.id ? next : t)) : [...ts, next]));
  }, []);

  // Keep reminders, the inbox and "missed" up to date: on every relevant change, once a minute, and when the app comes back.
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') setTick((n) => n + 1); });
    return () => { clearInterval(id); sub.remove(); };
  }, []);

  // Lock again after the app has been away for longer than the chosen time.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') {
        if (!authBusy.current) leftAt.current = Date.now();
      } else if (s === 'active') {
        if (shouldLockOnReturn(lockRef.current, leftAt.current, Date.now())) setLocked(true);
        leftAt.current = null;
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!ready) return;
    const run = async () => {
      const r = repo.current!;
      const now = new Date();
      const saveInbox = async (next: InboxItem[]) => {
        inboxRef.current = next;
        setInbox(next);
        await r.setSetting('notif.inbox', next);
      };

      // 1. Quietly mark tasks missed once their whole reminder ladder has passed.
      const ids = overdueIds(tasks, { now, settings: notifSettings, badDay, leaveDays });
      if (ids.length) {
        // Each device works this out for itself, so it is saved without syncing and without counting as an edit.
        const local = syncer.current!.local;
        const marked = (await local.listTasks()).filter((t) => ids.includes(t.id) && !t.missed && t.status !== 'done').map((t) => ({ ...t, missed: true }));
        for (const t of marked) await local.saveTask(t);
        setTasks((ts) => ts.map((t) => marked.find((m) => m.id === t.id) ?? t));
        if (notifSettings.missed) {
          const titles = tasks.filter((t) => (t.missed || ids.includes(t.id)) && t.status !== 'done' && !t.parked && t.dueDate === today).map((t) => t.title);
          await saveInbox(upsertMissedSummary(inboxRef.current, titles, now));
        }
      }

      // 2. Reminders whose time has passed now count as delivered: put them in the inbox.
      const old = (await r.getSetting<PlannedNotification[]>('notif.plan')) ?? [];
      const flushed = flushDue(inboxRef.current, old, now);
      if (flushed.changed) await saveInbox(flushed.inbox);

      // 3. Plan what is still to come and hand it to the phone. Without permission nothing is scheduled.
      const deliverable = permission === 'granted' || permission === 'unsupported';
      const focusUntil = focusRun ? new Date(now.getTime() + leftSec(focusRun, now) * 1000) : null;
      const open = new Set(tasks.filter((t) => t.status !== 'done' && !t.parked).map((t) => t.id));
      const extras = snoozes.filter((s) => s.taskId && open.has(s.taskId));
      const planCtx = { now, settings: notifSettings, badDay, leaveDays, focusUntil, dayClosed: !!dayRecord, weekClosed: weekly?.weekStart === weekStart(today) };
      const plan = deliverable ? planNotifications(tasks, planCtx, [...extras, ...pauseReminders(pauses, planCtx)]) : [];
      await notify.applyPlan(plan);
      await r.setSetting('notif.plan', plan);
    };
    chain.current = chain.current.then(run).catch(() => {});
    chain.current = chain.current.then(async () => setPermission(await notify.getPermission())).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, tasks, notifSettings, leaveDays, badDay, focusRun?.startedAt, focusRun?.pausedAt, focusRun?.totalSec, dayRecord, snoozes, permission, pauses, weekly, tick]);

  const store = useMemo<Store>(() => {
    const candidates = tasks.filter((t) => !skipped.includes(t.id));
    const whatNow = pickWhatNow(candidates, { badDay, today }) ?? (skipped.length ? pickWhatNow(tasks, { badDay, today }) : null);
    const find = (id: string) => tasks.find((x) => x.id === id);
    const apply = async (id: string, fn: (t: Task, now: Date) => Task) => {
      const t = find(id);
      if (t) await persist(fn(t, new Date()));
    };
    return {
      syncStatus, syncNow,
      async addPhoneDataToAccount() {
        const user = userRef.current;
        if (!user) return;
        await syncer.current!.adopt(user);
        setSyncStatus({ state: 'syncing' });
        await syncNow();
      },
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
      async scheduleTask(id, startTime, durationMin) {
        await apply(id, (t, now) => schedule(t, startTime, durationMin, today, now));
        // First time someone plans a time is the natural moment to ask to send reminders.
        if (permission === 'undetermined' && notifSettings.enabled) setPermission(await notify.requestPermission());
      },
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
      notifSettings, leaveDays, inbox, permission, unread: unreadCount(inbox),
      async setNotifSettings(patch) {
        const next = { ...notifSettings, ...patch };
        await repo.current!.setSetting('notif.settings', next);
        setNotifSettingsState(next);
        if (patch.enabled && permission === 'undetermined') setPermission(await notify.requestPermission());
      },
      async setLeaveDay(day, on) {
        const next = on ? [...new Set([...leaveDays, day])].sort() : leaveDays.filter((d) => d !== day);
        await repo.current!.setSetting('notif.leave', next);
        setLeaveDays(next);
      },
      async markNotifRead(id) {
        const next = markRead(inboxRef.current, id);
        inboxRef.current = next;
        setInbox(next);
        await repo.current!.setSetting('notif.inbox', next);
      },
      async markAllNotifsRead() {
        const next = markAllRead(inboxRef.current);
        inboxRef.current = next;
        setInbox(next);
        await repo.current!.setSetting('notif.inbox', next);
      },
      async askPermission() {
        setPermission(await notify.requestPermission());
      },
      async sendTestNotification() {
        const sent = await notify.sendTest();
        if (!sent && notify.canScheduleOnDevice) {
          setPermission(await notify.getPermission());
          return 'denied';
        }
        const now = new Date();
        const item: InboxItem = { id: `test:${now.getTime()}`, kind: 'test', title: 'RE:SET test', body: 'This is how a reminder looks. Nothing to do.', at: now.toISOString(), unread: true, taskId: null, go: 'none' };
        const next = [...inboxRef.current, item];
        inboxRef.current = next;
        setInbox(next);
        await repo.current!.setSetting('notif.inbox', next);
        return sent ? 'sent' : 'inbox';
      },
      async snoozeTask(id) {
        const t = find(id);
        if (!t) return;
        const next = [...snoozes.filter((s) => new Date(s.at).getTime() > Date.now()), snoozeNotification(t, new Date())];
        await repo.current!.setSetting('notif.snoozes', next);
        setSnoozes(next);
      },
      expenses, money, pauses, weekly, freshStartDays,
      weeklyIsDue: weeklyDue(new Date(), weekly),
      weeklyPlan: weeklyActive(weekly, today) ? weekly : null,
      freshStartCount: planFreshStart(tasks, new Date()).parked,
      async loadWeekSummary() {
        const r = repo.current!;
        const start = weekStart(today);
        const records: DayRecord[] = [];
        for (let i = 0; i < 7; i++) {
          const rec = await r.getSetting<DayRecord>(`reset:${addDays(start, i)}`);
          if (rec) records.push(rec);
        }
        return weekSummary({ tasks, skips, focus: focusSessions, expenses, records, today });
      },
      async finishWeeklyReset(change, goals) {
        const summary = await this.loadWeekSummary();
        const rec = finishWeekly(summary, change, goals, new Date());
        await repo.current!.setSetting('weekly.latest', rec);
        setWeekly(rec);
      },
      async startFresh() {
        const now = new Date();
        const plan = planFreshStart(tasks, now);
        for (const t of plan.save) await repo.current!.saveTask(t);
        const byId = new Map(plan.save.map((t) => [t.id, t]));
        setTasks((ts) => ts.map((t) => byId.get(t.id) ?? t));
        setFreshStartDays(null);
        return plan.parked;
      },
      dismissFreshStart() {
        setFreshStartDays(null);
      },
      onboardingNeeded,
      profileGoals: focusGoals(profile?.goals ?? []),
      async completeOnboarding({ goals, stepIds, nudge }) {
        const plan = planOnboarding({ goals, stepIds, nudge, now: new Date(), today, makeId: () => Crypto.randomUUID() });
        for (const t of plan.tasks) await persist(t);
        await repo.current!.setSetting('profile.onboarding', plan.profile);
        setProfile(plan.profile);
        setOnboardingNeeded(false);
        // Last, so the permission prompt on a phone comes after the screen has already moved on.
        await this.setNotifSettings(plan.notif);
      },
      account,
      accountConfigured: authService.configured,
      async signUp(email, password) {
        const r = await authService.signUp(email, password);
        if (r.kind === 'signedIn') setAccount({ status: 'in', user: r.user });
        return r;
      },
      async signIn(email, password) {
        const r = await authService.signIn(email, password);
        if (r.kind === 'signedIn') setAccount({ status: 'in', user: r.user });
        return r;
      },
      signOut: () => authService.signOut(),
      async skipOnboarding() {
        const p = skippedProfile(new Date());
        await repo.current!.setSetting('profile.onboarding', p);
        setProfile(p);
        setOnboardingNeeded(false);
      },
      lock,
      lockSupported,
      locked,
      async unlock() {
        authBusy.current = true;
        try {
          const out = authOutcome(await deviceAuth.authenticate('Unlock RE:SET'));
          if (out.kind !== 'retry') setLocked(false);
          return out;
        } finally {
          authBusy.current = false;
        }
      },
      async turnOnLock() {
        authBusy.current = true;
        try {
          const out = authOutcome(await deviceAuth.authenticate('Confirm to turn on App lock'), 'enable');
          if (out.kind === 'unlocked') {
            const next = { ...lockRef.current, enabled: true };
            await repo.current!.setSetting('lock.settings', next);
            setLockState(next);
          }
          return out;
        } finally {
          authBusy.current = false;
        }
      },
      async turnOffLock() {
        const next = { ...lockRef.current, enabled: false };
        await repo.current!.setSetting('lock.settings', next);
        setLockState(next);
      },
      async setLockGrace(sec) {
        const next = { ...lockRef.current, graceSec: sec };
        await repo.current!.setSetting('lock.settings', next);
        setLockState(next);
      },
      async loadDayRecords() {
        const all = await repo.current!.listSettings();
        return Object.entries(all)
          .filter(([k, v]) => k.startsWith('reset:') && typeof v === 'object' && v !== null && 'day' in v)
          .map(([, v]) => v as DayRecord);
      },
      async exportData(kind) {
        // Read straight from storage, so the file holds what is saved and not just what is on screen.
        const r = repo.current!;
        const all: AllData = {
          tasks: await r.listTasks(), skips: await r.listSkips(), focus: await r.listFocusSessions(), thoughts: await r.listThoughts(),
          expenses: await r.listExpenses(), pauses: await r.listPauses(), settings: await r.listSettings(),
        };
        const now = new Date();
        const saved = kind === 'backup'
          ? await saveTextFile(backupFilename(now), backupJson(buildBackup(all, now)), 'application/json')
          // The byte-order mark lets Excel read the rupee sign and other non-English text correctly.
          : await saveTextFile(csvFilename(kind, now), `\uFEFF${buildCsv(kind, all)}`, 'text/csv');
        return saved.message;
      },
      spentToday: spentOn(expenses, today),
      spentWeek: spentThisWeek(expenses, today),
      waitingPauses: waitingPauses(pauses),
      keptThisMonth: keptThisMonth(pauses, today),
      async setMoney(patch) {
        const next = { ...money, ...patch };
        await repo.current!.setSetting('money.settings', next);
        setMoneyState(next);
      },
      async addExpense(input) {
        const title = input.title.trim();
        if (!title || !(input.amount > 0)) return;
        const e = newExpense({ ...input, title }, new Date(), Crypto.randomUUID());
        await repo.current!.saveExpense(e);
        setExpenses((xs) => [...xs, e]);
      },
      async removeExpense(id) {
        await repo.current!.deleteExpense(id, new Date());
        setExpenses((xs) => xs.filter((x) => x.id !== id));
      },
      async pausePurchase(input) {
        if (!input.title.trim() || !(input.amount > 0)) return;
        const p = startPause(input, new Date(), Crypto.randomUUID());
        await repo.current!.savePause(p);
        setPauses((ps) => [...ps, p]);
        if (permission === 'undetermined' && notifSettings.enabled) setPermission(await notify.requestPermission());
      },
      async setPauseTag(id, tag) {
        const p = pauses.find((x) => x.id === id);
        if (!p) return;
        const next = setPauseTag(p, tag);
        await repo.current!.savePause(next);
        setPauses((ps) => ps.map((x) => (x.id === id ? next : x)));
      },
      async decidePause(id, choice) {
        const p = pauses.find((x) => x.id === id);
        if (!p || p.status !== 'waiting') return false;
        const now = new Date();
        const r = repo.current!;
        if (choice === 'buy') {
          const out = buyPause(p, now, Crypto.randomUUID());
          if (!out) return false;
          await r.saveExpense(out.expense);
          await r.savePause(out.pause);
          setExpenses((xs) => [...xs, out.expense]);
          setPauses((ps) => ps.map((x) => (x.id === id ? out.pause : x)));
          return true;
        }
        if (choice === 'save') {
          if (!hasGoal(money)) return false;
          const goal = addToGoal(money, p.amount);
          if (goal !== money) { await r.setSetting('money.settings', goal); setMoneyState(goal); }
        }
        const next = choice === 'skip' ? skipPause(p, now) : savePause(p, now);
        await r.savePause(next);
        setPauses((ps) => ps.map((x) => (x.id === id ? next : x)));
        return true;
      },
      async addWater(glasses = 1) {
        const next = Math.min(WATER_GOAL, water + Math.max(1, glasses));
        await repo.current!.setSetting(`water:${today}`, next);
        setWater(next);
      },
    };
  }, [ready, error, tasks, skips, today, badDay, water, skipped, dayRecord, focusRun, focusSessions, thoughts, notifSettings, leaveDays, inbox, snoozes, permission, expenses, pauses, money, weekly, freshStartDays, lock, lockSupported, locked, profile, onboardingNeeded, account, persist, syncStatus, syncNow]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

