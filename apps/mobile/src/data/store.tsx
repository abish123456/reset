import {
  SHRINK_MIN,
  addNote, countUse, mergeFeedback, remindIn, type Activity, type FeedbackState,
  type AccountState, type SignInResult, type SignUpResult,
  allEntries, entriesFor, workKey, type Project, type TimeEntry, type WorkRun,
  activeSeries, currentStreak, easePct, eased, easeWater, FOCUS_GOAL_MIN, type FreshPlan, stepGoal, stepTicks, billExpenseId, allDues, dueKey, dueOfKey, finishDue, newDue, sortDues, undoDue, type Due, type DueDraft,
  createSyncer, type AuthUser, type Syncer, type SyncStatus,
  focusGoals, needsOnboarding, planSetup, skippedProfile, type SetupAnswers, type OnboardingProfile,
  authOutcome, mergeLockSettings, shouldLockOnReturn, type AuthOutcome, type LockSettings,
  backupFilename, backupJson, buildBackup, buildCsv, csvFilename, type AllData, type CsvKind,
  addDays, finishWeekly, planFreshStart, quietDays, shouldOfferFreshStart, weekSummary, weekStart, weeklyActive, weeklyDue,
  addToGoal, hasGoal, applySkip, dueOccurrences, ruleFor, setRepeat, type RepeatChoice, buyPause, complete, extendRun, mergeMoneySettings, newExpense, pauseReminders, savePause, setPauseTag, skipPause, spentOn, spentThisWeek, startPause, keptThisMonth, waitingPauses, finishRun, flushDue, focusMinutesOn, leftSec, localDay, markAllRead, markRead, mergeSettings, overdueIds, planNotifications, unreadCount, upsertMissedSummary, missedToday, moveToTomorrow, park, pauseRun, pickWhatNow, planCloseDay, reopen, resumeRun, schedule, scorecard, setEssential, skipAhead, splitTasks, startRun, topReason, unpark, unschedule,
  type WeekSummary, type WeeklyChange, type WeeklyRecord,
  answeredId, inboxId, snoozeAgain, type Answer,
  MAX_TRIP_MIN, allTrips, isHot, mergeTravelSettings, needsWeather, routeKey, tripKey, type ActiveTrip, type TravelMode, type TravelSettings, type Trip, type Weather,
  daySteps, mergeWalkSettings, stepsKey, walkKey, walkedMin, walksOn, type Walk, type WalkSettings,
  drinkKey, drinksOn, totalMl, mergeWaterSettings, waterTarget, type Drink, type WaterSettings, type WaterTarget,
  isNight, mergeSleepSettings, nightFromTimes, sleepKey, type SleepNight, type SleepSettings,
  scheduleAlarm, type Alarm,
  EMPTY_DAY, clockLabel, dayType, officeKey, restDays, type OfficeDay,
  mergeProfileDetails, mergeHomeModules, sortPlaces, type ProfileDetails, type Place, type HomeModules,
  type CloseDayInput, type DayRecord, type Expense, type ExpenseCategory, type MoneySettings, type PauseTag, type PayMethod, type PurchasePause, type FocusRun, type FocusSession, type InboxItem, type NotificationSettings, type ParkedThought, type PlannedNotification, type Repo, type Scorecard, type SkipChoice, type SkipReason, type SkipRecord, type Task, type TaskLists, travelStops, type TripSuggestion,
} from '@reset/core';
import * as Crypto from 'expo-crypto';
import { AppState } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { noteCrash } from './crashes';
import { authService } from './authService';
import { askForLocation, canNoticeTrips, startMeasuring, stopMeasuring } from './geo';
import { useAutoTravel, type AutoTravel } from './useAutoTravel';
import { openRepo } from './db';
import * as notify from './notify';
import { fetchWeather } from './weather';
import { askStepAccess, canCountSteps, hasStepAccess, stepsBetween } from './steps';
import * as deviceAuth from './deviceAuth';
import { transportFor } from './syncTransport';
import { saveTextFile } from './saveFile';

interface NewTask {
  title: string;
  big?: boolean;
  essential?: boolean;
  estimateMin?: number | null;
  /** YYYY-MM-DD. Defaults to today. */
  dueDate?: string | null;
  /** Come back every day, on weekdays or weekly. */
  repeat?: RepeatChoice | null;
  /** 24-hour HH:MM. A task with a time gets reminders. */
  startTime?: string | null;
  projectId?: string | null;
  /** The smallest step that still counts. */
  minimumVersion?: string | null;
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
  /** Every saved trip, oldest first, and the one going on now. */
  trips: Trip[];
  trip: ActiveTrip | null;
  travel: TravelSettings;
  weather: Weather | null;
  setTravel(patch: Partial<TravelSettings>): Promise<void>;
  startTrip(from: string, to: string, mode: TravelMode): Promise<void>;
  /** Trips and arrivals the phone noticed, and the places it watches. */
  auto: AutoTravel;
  saveNoticedTrip(trip: TripSuggestion, mode: TravelMode): Promise<void>;
  /** Mark In at the time the phone noticed you reach the office. */
  markNoticedArrival(): Promise<void>;
  /** Keeps the trip. Null if it was too short or too long to be real. */
  arrive(): Promise<Trip | null>;
  cancelTrip(): Promise<void>;
  removeTrip(id: string): Promise<void>;
  /** Today's walks and step total, and the last seven days of totals, oldest first. */
  walks: Walk[];
  steps: { steps: number; from: 'phone' | 'walks' };
  stepWeek: Array<{ day: string; steps: number }>;
  walkSettings: WalkSettings;
  /** Habits that can be ticked off from steps, and the one that is. */
  stepHabits: Array<{ seriesId: string; title: string }>;
  stepHabit: { seriesId: string; title: string } | null;
  /** Null stops it. The habit itself stays. */
  setStepHabit(seriesId: string | null): Promise<void>;
  /** A new daily habit, ticked off from steps. */
  addStepHabit(): Promise<void>;
  /** When the walk going on now started, or null. */
  walkStartedAt: string | null;
  /** Measuring a timed walk's distance by location: whether this device can, and whether it is on. */
  canMeasureWalk: boolean;
  walkMeasure: boolean;
  /** False if location was not allowed. */
  setWalkMeasure(on: boolean): Promise<boolean>;
  /** "unavailable": this device cannot count steps. "off": it can, once allowed. */
  stepAccess: 'unavailable' | 'off' | 'on';
  setWalkSettings(patch: Partial<WalkSettings>): Promise<void>;
  connectSteps(): Promise<boolean>;
  startWalk(): Promise<void>;
  /** Keeps the walk. False if it was under a minute and so not kept. */
  stopWalk(): Promise<boolean>;
  cancelWalk(): Promise<void>;
  addWalk(minutes: number): Promise<void>;
  removeWalk(id: string): Promise<void>;
  /** Today's drinks, their total and the target. */
  drinks: Drink[];
  waterMl: number;
  waterTarget: WaterTarget;
  waterSettings: WaterSettings;
  setWaterSettings(patch: Partial<WaterSettings>): Promise<void>;
  sleepSettings: SleepSettings;
  setSleepSettings(patch: Partial<SleepSettings>): Promise<void>;
  /** When "Going to bed" was tapped, until "I'm up". */
  inBedSince: string | null;
  /** Recorded nights by the day of waking, the last two weeks. */
  nights: Record<string, SleepNight>;
  goToBed(): Promise<void>;
  /** Saves the night that began with "Going to bed". False if there was none, or it was forgotten. */
  wakeUp(): Promise<boolean>;
  /** Add or fix a night by its two times. False if they do not make a night. */
  saveNight(wakeDay: string, bed: string, wake: string): Promise<boolean>;
  rateNight(wakeDay: string, rating: number): Promise<void>;
  alarms: Alarm[];
  saveAlarm(alarm: Omit<Alarm, 'date' | 'id'> & { id?: string }): Promise<void>;
  removeAlarm(id: string): Promise<void>;
  /** Office days and hours, height, town. */
  details: ProfileDetails;
  setDetails(patch: Partial<ProfileDetails>): Promise<void>;
  places: Place[];
  savePlace(place: Omit<Place, 'id'> & { id?: string }): Promise<void>;
  removePlace(id: string): Promise<void>;
  /** Office records by day. Leave is kept with the leave days. */
  officeLog: Record<string, OfficeDay>;
  saveOfficeDay(day: string, patch: Partial<OfficeDay>): Promise<void>;
  clearOfficeDay(day: string): Promise<void>;
  /** Tap In or Out now. */
  clockIn(): Promise<void>;
  clockOut(): Promise<void>;
  /** Leave days, holidays and week offs: the mornings that use the days-off wake time. */
  restDays: string[];
  /** Which parts show on Home. */
  modules: HomeModules;
  setModules(patch: Partial<HomeModules>): Promise<void>;
  /** The goals picked at the start; up to three. */
  setProfileGoals(goals: string[]): Promise<void>;
  /** Reminders and alarms still to come, soonest first. */
  upcoming: PlannedNotification[];
  /** Confirm, snooze or skip a reminder: the one place every module's answers go through. */
  answer(item: PlannedNotification, action: Answer, minutes?: number, at?: string): Promise<void>;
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
  /** The work timer: the one running now, every kept stretch of time, and the projects. */
  workRun: WorkRun | null;
  workEntries: TimeEntry[];
  projects: Project[];
  /** Start timing a task. One already running is stopped and kept first. */
  startWork(taskId: string): Promise<void>;
  /** False if it was under a minute and so not kept. */
  stopWork(): Promise<boolean>;
  /** Stop without counting the time. */
  discardWork(): Promise<void>;
  /** Time you forgot to start the timer for, ending now. */
  addWorkTime(taskId: string, minutes: number): Promise<void>;
  removeWorkEntry(id: string): Promise<void>;
  addProject(name: string, goal: string): Promise<void>;
  removeProject(id: string): Promise<void>;
  setTaskProject(taskId: string, projectId: string | null): Promise<void>;
  /** The smallest step that still counts; empty removes it. */
  setSmallestVersion(taskId: string, text: string): Promise<void>;
  /** Bills and renewals. */
  dues: Due[];
  /** Add one, or change the one with this id. */
  saveDue(draft: DueDraft, id?: string): Promise<void>;
  /** Paid or sorted: moves on to the next time. */
  finishDue(id: string): Promise<void>;
  undoDue(id: string): Promise<void>;
  removeDue(id: string): Promise<void>;
  startTask(id: string): Promise<void>;
  /** Essential tasks stay on screen in Bad Day Mode. */
  toggleEssential(id: string): Promise<void>;
  /** Start, change or stop (null) a task coming back. */
  setRepeat(id: string, choice: RepeatChoice | null): Promise<void>;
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
  /** Record one drink. Without an amount it is one of your usual cups. */
  addWater(ml?: number): Promise<void>;
  removeDrink(id: string): Promise<void>;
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
  /** Pauses open tasks and, when some are picked, every habit but those. Targets then build back up. */
  startFresh(keepHabits?: string[]): Promise<number>;
  /** Days in a row with something finished. */
  streak: number;
  /** Sync switched off on this device only; changes wait here until it is on again. */
  syncPaused: boolean;
  setSyncPaused(on: boolean): Promise<void>;
  /** Leave days and Bad Day Mode days: habits are not counted as missed on them. */
  protectedDays: string[];
  /** 100, or lower while building back up after a Fresh Start. */
  easePct: number;
  stepGoal: number;
  focusGoal: number;
  dismissFreshStart(): void;
  /** True on a brand new install, until onboarding is finished or skipped. */
  onboardingNeeded: boolean;
  /** The goals picked in onboarding that can also be this week's focus. Empty if skipped. */
  profileGoals: string[];
  /** Save the starter steps the user kept, their goals and notification choice. */
  completeOnboarding(answers: SetupAnswers): Promise<void>;
  skipOnboarding(): Promise<void>;
  /** What people typed after doing things, and use counts. They stay on this device until the person sends them. */
  feedback: FeedbackState;
  /** What was just done and can be commented on, or null. */
  asking: Activity | null;
  /** Keeps the line typed about it. An empty one is a skip. */
  answerAsk(text: string): Promise<void>;
  setAskQuestions(on: boolean): Promise<void>;
  /** A screen was opened. */
  countOpen(part: string): Promise<void>;
  /** Offer to send the feedback again in this many days. */
  remindFeedback(days: number): Promise<void>;
  /** Optional account. The app works fully without one; signing out never removes local data. */
  account: AccountState;
  /** False when this build has no server details. */
  accountConfigured: boolean;
  signUp(email: string, password: string): Promise<SignUpResult>;
  signIn(email: string, password: string): Promise<SignInResult>;
  googleAvailable: boolean;
  signInWithGoogle(): Promise<SignInResult | { kind: 'cancelled' }>;
  /** An error message, or null once signed out. */
  signOut(): Promise<string | null>;
  /** Delete the signed-in account and its server copy. What is on this device stays. */
  /** A null password means confirming with Google instead. */
  deleteAccount(password: string | null): Promise<string | null>;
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
  /** Every stored setting, for views that look back further than the screens keep in memory. */
  loadSettings(): Promise<Record<string, unknown>>;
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
  const [drinks, setDrinks] = useState<Drink[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const tripsRef = useRef<Trip[]>([]);
  const [trip, setTripState] = useState<ActiveTrip | null>(null);
  const tripRef = useRef<ActiveTrip | null>(null);
  const [travelState, setTravelState] = useState<TravelSettings>(() => mergeTravelSettings(null));
  const travelRef = useRef(travelState);
  travelRef.current = travelState;
  const [weather, setWeather] = useState<Weather | null>(null);
  /** When the weather was last asked for, so a failure is not retried every minute. */
  const askedWeather = useRef('');
  const [walkLog, setWalkLog] = useState<Record<string, Walk[]>>({});
  const [stepCounts, setStepCounts] = useState<Record<string, number>>({});
  const stepRef = useRef<Record<string, number>>({});
  const [walkState, setWalkState] = useState<WalkSettings>(() => mergeWalkSettings(null));
  /** Days the walking habit has already been dealt with. */
  const tickedRef = useRef<string[]>([]);
  const [walkStartedAt, setWalkStartedAt] = useState<string | null>(null);
  const [walkMeasure, setWalkMeasureState] = useState(false);
  /** A trip and a walk share one measurement: whichever this says owns it. */
  const measuringRef = useRef<'trip' | 'walk' | null>(null);
  const [waterSettings, setWaterState] = useState<WaterSettings>(() => mergeWaterSettings(null));
  const [sleepSettings, setSleepState] = useState<SleepSettings>(() => mergeSleepSettings(null));
  const [inBedSince, setInBedSince] = useState<string | null>(null);
  const [nights, setNights] = useState<Record<string, SleepNight>>({});
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [details, setDetailsState] = useState<ProfileDetails>(() => mergeProfileDetails(null));
  // Weather saved for a town you have since changed is not yours.
  const localWeather = weather && weather.town === details.town.trim() ? weather : null;
  const [places, setPlaces] = useState<Place[]>([]);
  const [officeLog, setOfficeLog] = useState<Record<string, OfficeDay>>({});
  // Read through a ref, so two quick taps do not overwrite each other.
  const officeRef = useRef<Record<string, OfficeDay>>({});
  const [modules, setModulesState] = useState<HomeModules>(() => mergeHomeModules(null));
  const [upcoming, setUpcoming] = useState<PlannedNotification[]>([]);
  const [answered, setAnswered] = useState<string[]>([]);
  const answeredRef = useRef<string[]>([]);
  const snoozesRef = useRef<PlannedNotification[]>([]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [dayRecord, setDayRecord] = useState<DayRecord | null>(null);
  const [focusRun, setFocusRun] = useState<FocusRun | null>(null);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [thoughts, setThoughts] = useState<ParkedThought[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [pauses, setPauses] = useState<PurchasePause[]>([]);
  const [weekly, setWeekly] = useState<WeeklyRecord | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [workEntries, setWorkEntries] = useState<TimeEntry[]>([]);
  const [workRun, setWorkRun] = useState<WorkRun | null>(null);
  const runRef = useRef<WorkRun | null>(null);
  const [dues, setDues] = useState<Due[]>([]);
  const duesRef = useRef<Due[]>([]);
  const [freshStartDays, setFreshStartDays] = useState<number | null>(null);
  const [freshPlan, setFreshPlan] = useState<FreshPlan | null>(null);
  const [badDays, setBadDays] = useState<string[]>([]);
  const [syncPaused, setSyncPausedState] = useState(false);
  const syncPausedRef = useRef(false);
  const [money, setMoneyState] = useState<MoneySettings>(() => mergeMoneySettings(null));
  const [notifSettings, setNotifSettingsState] = useState<NotificationSettings>(() => mergeSettings(null));
  const [leaveDays, setLeaveDays] = useState<string[]>([]);
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const [snoozes, setSnoozes] = useState<PlannedNotification[]>([]);
  const [permission, setPermission] = useState<notify.Permission>('unsupported');
  const [tick, setTick] = useState(0);
  const [profile, setProfile] = useState<OnboardingProfile | null>(null);
  const [account, setAccount] = useState<AccountState>({ status: 'loading' });
  const [feedback, setFeedback] = useState<FeedbackState>(() => mergeFeedback(null));
  const feedbackRef = useRef(feedback);
  const [asking, setAsking] = useState<Activity | null>(null);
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
      let savedTasks = await r.listTasks();
      // Today's habits. Every device works these out for itself, so they are saved without syncing.
      const habits = dueOccurrences(savedTasks, today);
      if (habits.length) {
        for (const t of habits) await syncer.current!.local.saveTask(t);
        savedTasks = [...savedTasks, ...habits];
      }
      const savedProfile = await r.getSetting<OnboardingProfile>('profile.onboarding');
      const savedSkips = await r.listSkips();
      const savedBadDay = (await r.getSetting<boolean>(`badDay:${today}`)) ?? false;
      const all = await r.listSettings();
      const savedNights: Record<string, SleepNight> = {};
      for (let i = 0; i < 14; i++) {
        const day = addDays(today, -i);
        const night = all[sleepKey(day)] as SleepNight | undefined;
        if (night?.bedAt && night.wakeAt) savedNights[day] = night;
      }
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
      setBadDays(Object.keys(all).filter((k) => k.startsWith('badDay:') && all[k] === true).map((k) => k.slice(7)));
      setFreshPlan((all['fresh.plan'] as FreshPlan | undefined) ?? null);
      setDrinks(drinksOn(all, today));
      const walked: Record<string, Walk[]> = {};
      const counted: Record<string, number> = {};
      for (let i = 0; i < 7; i++) {
        const day = addDays(today, -i);
        walked[day] = walksOn(all, day);
        const n = all[stepsKey(day)];
        if (typeof n === 'number') counted[day] = n;
      }
      setWalkLog(walked);
      stepRef.current = counted;
      setStepCounts(counted);
      setWalkState(mergeWalkSettings(all['walk.settings'] as Partial<WalkSettings> | undefined));
      tickedRef.current = (all['walk.ticked'] as string[] | undefined) ?? [];
      tripsRef.current = allTrips(all);
      setTrips(tripsRef.current);
      setTravelState(mergeTravelSettings(all['travel.settings'] as Partial<TravelSettings> | undefined));
      setWaterState(mergeWaterSettings(all['water.settings'] as Partial<WaterSettings> | undefined));
      setSleepState(mergeSleepSettings(all['sleep.settings'] as Partial<SleepSettings> | undefined));
      setNights(savedNights);
      setAlarms((all['alarms'] as Alarm[] | undefined) ?? []);
      setDetailsState(mergeProfileDetails(all['profile.details'] as Partial<ProfileDetails> | undefined));
      setPlaces((all['places'] as Place[] | undefined) ?? []);
      const log: Record<string, OfficeDay> = {};
      for (const [key, value] of Object.entries(all)) {
        // A cleared day is stored empty, so other phones hear of it.
        if (key.startsWith('office:') && value) log[key.slice(7)] = value as OfficeDay;
      }
      officeRef.current = log;
      setOfficeLog(log);
      setModulesState(mergeHomeModules(all['home.modules'] as Partial<HomeModules> | undefined));
      setDayRecord(savedDay);
      setLeaveDays(savedLeave);
      setFocusSessions(savedFocus);
      setThoughts(savedThoughts);
      setExpenses(savedExpenses);
      setPauses(savedPauses);
      setMoneyState(savedMoney);
      setWeekly(savedWeekly);
      setProjects((all['work.projects'] as Project[] | undefined) ?? []);
      setWorkEntries(allEntries(all));
      duesRef.current = allDues(all);
      feedbackRef.current = mergeFeedback(all['feedback'] as Partial<FeedbackState> | undefined);
      setFeedback(feedbackRef.current);
      setDues(duesRef.current);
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
        syncPausedRef.current = (await r.getSetting<boolean>('sync.paused')) ?? false;
        setSyncPausedState(syncPausedRef.current);
        setNotifSettingsState(mergeSettings(await r.getSetting<Partial<NotificationSettings>>('notif.settings')));
        inboxRef.current = (await r.getSetting<InboxItem[]>('notif.inbox')) ?? [];
        setInbox(inboxRef.current);
        snoozesRef.current = (await r.getSetting<PlannedNotification[]>('notif.snoozes')) ?? [];
        setSnoozes(snoozesRef.current);
        answeredRef.current = (await r.getSetting<string[]>('notif.answered')) ?? [];
        setAnswered(answeredRef.current);
        setInBedSince((await r.getSetting<string>('sleep.inBed')) ?? null);
        setWalkStartedAt((await r.getSetting<string>('walk.active')) ?? null);
        setWalkMeasureState((await r.getSetting<boolean>('walk.measure')) ?? false);
        measuringRef.current = (await r.getSetting<'trip' | 'walk'>('geo.measuring')) ?? null;
        tripRef.current = (await r.getSetting<ActiveTrip>('trip.active')) ?? null;
        setTripState(tripRef.current);
        setWeather((await r.getSetting<Weather>('weather.cache')) ?? null);
        runRef.current = (await r.getSetting<WorkRun>('work.run')) ?? null;
        setWorkRun(runRef.current);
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
        noteCrash(e);
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [today, loadData]);

  /** Signing in again starts with sync on. */
  const resumeSync = async () => {
    syncPausedRef.current = false;
    setSyncPausedState(false);
    await repo.current!.setSetting('sync.paused', false);
  };

  const userId = account.status === 'in' ? account.user.id : null;
  userRef.current = account.status === 'in' ? account.user : null;

  /** One sync at a time. A request made while one is running causes one more afterwards. */
  const syncNow = useCallback(async () => {
    const sync = syncer.current;
    if (!sync || !userRef.current || syncPausedRef.current) return;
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

  const keepRun = useCallback(async (next: WorkRun | null) => {
    runRef.current = next; // Set before anything is awaited, so a run can never be kept twice.
    setWorkRun(next);
    await repo.current!.setSetting('work.run', next);
  }, []);

  const keepEntries = useCallback(async (made: TimeEntry[]) => {
    for (const { id, ...record } of made) await repo.current!.setSetting(workKey(localDay(new Date(record.startedAt)), id), record);
    setWorkEntries((all) => [...all, ...made].sort((a, b) => a.startedAt.localeCompare(b.startedAt)));
  }, []);

  /** Stop the running timer and, unless it is thrown away, keep its time on record and on the task. */
  const endRun = useCallback(async (task: Task | undefined, keep = true) => {
    const run = runRef.current;
    if (!run) return false;
    const now = new Date();
    await keepRun(null);
    const made = keep ? entriesFor(run, task ?? { title: 'Removed task', projectId: null }, now, () => Crypto.randomUUID()) : [];
    await keepEntries(made);
    if (task) {
      const sec = made.reduce((n, e) => n + e.seconds, 0);
      await persist({ ...task, status: task.status === 'progress' ? 'paused' : task.status, workedSec: task.workedSec + sec, updatedAt: now.toISOString() });
    }
    return made.length > 0;
  }, [keepRun, keepEntries, persist]);

  // Finishing or parking the task, or switching the work timer off, stops the clock however it was done.
  useEffect(() => {
    if (!ready || !workRun) return;
    const task = tasks.find((t) => t.id === workRun.taskId);
    if (!task || task.status === 'done' || task.parked || !modules.work) void endRun(task);
  }, [ready, workRun, tasks, modules.work, endRun]);

  // Tick the walking habit for any day whose steps reached the goal.
  useEffect(() => {
    if (!ready || !modules.walking || !walkState.habit) return;
    const from = walkState.habitFrom ?? today;
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i))
      .filter((day) => day >= from)
      .map((day) => ({ day, steps: daySteps(stepCounts[day], walkLog[day] ?? []).steps }));
    const ticks = stepTicks(tasks, walkState.habit, days, eased(stepGoal(walkState), easePct(freshPlan, today), 100), tickedRef.current);
    if (!ticks.length) return;
    // Noted before anything is awaited, so a day is never dealt with twice.
    tickedRef.current = [...tickedRef.current, ...ticks.map((t) => t.key)].slice(-60);
    void (async () => {
      for (const t of ticks) if (t.open) await persist(complete(t.open, t.day === today ? new Date() : new Date(`${t.day}T23:00:00`)));
      await repo.current!.setSetting('walk.ticked', tickedRef.current);
    })();
  }, [ready, tasks, stepCounts, walkLog, walkState, today, modules.walking, persist, freshPlan]);

  // Keep reminders, the inbox and "missed" up to date: on every relevant change, once a minute, and when the app comes back.
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') setTick((n) => n + 1); });
    return () => { clearInterval(id); sub.remove(); };
  }, []);

  /** Read the last week's steps from the phone and keep any total that has changed. */
  const readSteps = useCallback(async () => {
    if (!repo.current || !hasStepAccess()) return;
    const now = new Date();
    for (let i = 0; i < 7; i++) {
      const day = addDays(today, -i);
      const from = new Date(`${day}T00:00:00`);
      const to = i === 0 ? now : new Date(`${addDays(day, 1)}T00:00:00`);
      const n = await stepsBetween(from, to);
      if (n > 0 && n !== stepRef.current[day]) {
        stepRef.current = { ...stepRef.current, [day]: n };
        setStepCounts(stepRef.current);
        await repo.current.setSetting(stepsKey(day), n);
      }
    }
  }, [today]);
  useEffect(() => { if (ready) void readSteps().catch(() => {}); }, [ready, tick, readSteps]);

  useEffect(() => {
    const town = details.town.trim();
    const now = new Date();
    if (!ready || !town || !needsWeather(weather, town, now)) return;
    const slot = `${town}@${Math.floor(now.getTime() / 900_000)}`;
    if (askedWeather.current === slot) return;
    // Wait for typing to stop before asking about a town.
    const wait = setTimeout(() => {
      askedWeather.current = slot;
      void fetchWeather(town).then(async (w) => {
        if (!w || askedWeather.current !== slot) return;
        setWeather(w);
        await repo.current!.setSetting('weather.cache', w);
      }).catch(() => {});
    }, 1500);
    return () => clearTimeout(wait);
  }, [ready, tick, details.town, weather]);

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
      const drunk = totalMl(drinks);
      const water = isHot(localWeather, today) ? { ...waterSettings, hotDay: today } : waterSettings;
      const target = easeWater(waterTarget(water, today, walkedMin(walkLog[today] ?? [])), easePct(freshPlan, today)).ml;
      // A snoozed reminder is dropped once it no longer matters.
      const office = officeLog[today];
      const extras = snoozes.filter((s) => (s.taskId ? open.has(s.taskId)
        : s.kind === 'water' ? drunk < target
        : s.kind === 'office-in' ? !office?.in
        : s.kind === 'office-out' ? !office?.out
        : s.kind === 'leave' ? !office?.in && !trip
        : true));
      const planCtx = {
        now, settings: notifSettings, badDay, leaveDays, focusUntil, dayClosed: !!dayRecord, weekClosed: weekly?.weekStart === weekStart(today),
        water: { drunkMl: drunk, targetMl: target, cupMl: waterSettings.cupMl, lastDrinkAt: drinks.filter((d) => d.id !== 'earlier').at(-1)?.at ?? null },
        alarms,
        sleep: { settings: sleepSettings, inBed: !!inBedSince, lastWakeDay: nights[today] ? today : null, officeDays: details.officeDays, restDays: restDays(officeLog, leaveDays) },
        office: { remind: details.officeReminder, start: details.officeStart, end: details.officeEnd, officeDays: details.officeDays, log: officeLog },
        travel: {
          settings: travelState, trips, arriveBy: details.officeStart, officeDays: details.officeDays, log: officeLog,
          goingOn: trip ? localDay(new Date(trip.leftAt)) : null,
        },
        dues: modules.due ? dues : [],
        working: workRun ? { title: tasks.find((t) => t.id === workRun.taskId)?.title ?? 'your task', startedAt: workRun.startedAt } : null,
        answered,
      };
      const plan = planNotifications(tasks, planCtx, [...extras, ...pauseReminders(pauses, planCtx)]);
      setUpcoming(plan);
      const scheduled = deliverable ? plan : [];
      await notify.applyPlan(scheduled, notifSettings.snoozeMin, notifSettings.sound);
      await r.setSetting('notif.plan', scheduled);
    };
    chain.current = chain.current.then(run).catch(() => {});
    chain.current = chain.current.then(async () => setPermission(await notify.getPermission())).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, tasks, notifSettings, leaveDays, badDay, focusRun?.startedAt, focusRun?.pausedAt, focusRun?.totalSec, dayRecord, snoozes, permission, pauses, weekly, drinks, waterSettings, trips, travelState, trip, weather, walkLog, sleepSettings, inBedSince, nights, alarms, details, officeLog, answered, workRun, dues, modules.due, tick, freshPlan]);

  const auto = useAutoTravel({ repo, ready, tick, today, stops: travelStops(places), trips });

  const store = useMemo<Store>(() => {
    const candidates = tasks.filter((t) => !skipped.includes(t.id));
    const whatNow = pickWhatNow(candidates, { badDay, today }) ?? (skipped.length ? pickWhatNow(tasks, { badDay, today }) : null);
    const find = (id: string) => tasks.find((x) => x.id === id);
    const apply = async (id: string, fn: (t: Task, now: Date) => Task) => {
      const t = find(id);
      if (t) await persist(fn(t, new Date()));
    };
    const keepFeedback = async (next: FeedbackState) => {
      feedbackRef.current = next;
      setFeedback(next);
      await repo.current!.setSetting('feedback', next);
    };
    /** Something was done: count it, and offer a box to say something about it. */
    const finished = async (what: Activity) => {
      if (feedbackRef.current.ask) setAsking(what);
      await keepFeedback(countUse(feedbackRef.current, `done:${what}`, today));
    };
    const addWater = async (ml?: number) => {
      const amount = Math.round(ml ?? waterSettings.cupMl);
      if (!(amount > 0)) return;
      // Its own record, so quick taps and other phones never overwrite each other.
      const drink = { id: Crypto.randomUUID(), at: new Date().toISOString(), ml: Math.min(amount, 2000) };
      await repo.current!.setSetting(drinkKey(today, drink.id), { at: drink.at, ml: drink.ml });
      setDrinks((ds) => [...ds, drink]);
      await finished('water');
    };
    const goToBed = async () => {
      const at = new Date().toISOString();
      await repo.current!.setSetting('sleep.inBed', at);
      setInBedSince(at);
    };
    const keepNight = async (wakeDay: string, night: SleepNight) => {
      await repo.current!.setSetting(sleepKey(wakeDay), night);
      setNights((n) => ({ ...n, [wakeDay]: night }));
      await finished('sleep');
    };
    const wakeUpAt = async (now: Date) => {
      const bedAt = (await repo.current!.getSetting<string>('sleep.inBed')) ?? null;
      await repo.current!.setSetting('sleep.inBed', null);
      setInBedSince(null);
      if (!bedAt || !isNight(new Date(bedAt), now)) return false;
      await keepNight(localDay(now), { bedAt, wakeAt: now.toISOString() });
      return true;
    };
    const wakeUp = () => wakeUpAt(new Date());
    const keepActive = async (next: ActiveTrip | null) => {
      tripRef.current = next;
      setTripState(next);
      await repo.current!.setSetting('trip.active', next);
    };
    const measureFor = async (what: 'trip' | 'walk') => {
      if (!(await startMeasuring(what))) return;
      measuringRef.current = what;
      await repo.current!.setSetting('geo.measuring', what);
    };
    /** The kilometres measured for this, or null. Leaves the other one's measurement alone. */
    const measured = async (what: 'trip' | 'walk'): Promise<number | null> => {
      // A trip begun before owners were noted has none.
      if (what === 'trip' ? measuringRef.current === 'walk' : measuringRef.current !== 'walk') return null;
      measuringRef.current = null;
      await repo.current!.setSetting('geo.measuring', null);
      return stopMeasuring();
    };
    const startTripAt = async (from: string, to: string, mode: TravelMode, at: Date) => {
      if (tripRef.current || from === to) return;
      await keepActive({ from, to, mode, leftAt: at.toISOString() });
      // A trip takes over from a walk being measured.
      if (auto.measureRef.current) await measureFor('trip');
    };
    const keepTrip = async (trip: Trip) => {
      const { id, ...record } = trip;
      await repo.current!.setSetting(tripKey(localDay(new Date(trip.leftAt)), id), record);
      tripsRef.current = [...tripsRef.current, trip].sort((a, b) => a.leftAt.localeCompare(b.leftAt));
      setTrips(tripsRef.current);
      await finished('trip');
    };
    const putOfficeDay = async (day: string, record: OfficeDay | null) => {
      const next = { ...officeRef.current };
      if (record) next[day] = record; else delete next[day];
      officeRef.current = next;
      setOfficeLog(next);
      await repo.current!.setSetting(officeKey(day), record);
    };
    const setLeave = async (day: string, on: boolean) => {
      if (on === leaveDays.includes(day)) return;
      const next = on ? [...leaveDays, day].sort() : leaveDays.filter((d) => d !== day);
      setLeaveDays(next);
      await repo.current!.setSetting('notif.leave', next);
    };
    const saveOfficeDay = async (day: string, patch: Partial<OfficeDay>) => {
      // Marking a day as leave here is the same as marking it a leave day anywhere else.
      if (patch.type !== undefined) await setLeave(day, patch.type === 'leave');
      const before = officeRef.current[day] ?? EMPTY_DAY;
      const record = { ...before, ...patch };
      if (record.in || record.out) {
        record.start ??= details.officeStart;
        record.end ??= details.officeEnd;
      }
      await putOfficeDay(day, record);
    };
    const tap = async (which: 'in' | 'out') => {
      const now = new Date();
      const day = localDay(now);
      // The first tap stands; changing it is done on the Office screen.
      if (officeRef.current[day]?.[which]) return;
      const type = dayType(day, officeRef.current[day], details.officeDays, leaveDays);
      // Tapping on a day off means you did work.
      const working = type === 'office' || type === 'wfh' || type === 'half-day' ? type : 'office';
      await saveOfficeDay(day, { type: working, [which]: clockLabel(now.toISOString()) });
      await finished('office');
    };
    const saveSnoozes = async (next: PlannedNotification[]) => {
      snoozesRef.current = next;
      setSnoozes(next);
      await repo.current!.setSetting('notif.snoozes', next);
    };
    const keepDue = async (due: Due) => {
      duesRef.current = sortDues([...duesRef.current.filter((d) => d.id !== due.id), due]);
      setDues(duesRef.current);
      const { id, ...record } = due;
      await repo.current!.setSetting(dueKey(id), record);
    };
    const settleDue = async (id: string, when: Date) => {
      const due = duesRef.current.find((d) => d.id === id);
      if (!due || due.finished) return;
      await keepDue(finishDue(due, localDay(when)));
      await finished('bill');
      // With Money on, paying a bill is recorded there too.
      if (!modules.money || !due.amount) return;
      const paid = newExpense({ title: due.title, amount: due.amount, category: 'Bills', pay: 'UPI' }, when, billExpenseId(due.id, due.date));
      await repo.current!.saveExpense(paid);
      setExpenses((xs) => [...xs.filter((x) => x.id !== paid.id), paid]);
    };
    const answer = async (item: PlannedNotification, action: Answer, minutes?: number, at?: string) => {
      const r = repo.current!;
      const now = new Date();
      // The alarm screen may have been answered a while before the app hears of it.
      const when = at ? new Date(at) : now;
      // Answered once: it is not sent again.
      answeredRef.current = [...answeredRef.current.filter((x) => x !== answeredId(item)), answeredId(item)].slice(-200);
      setAnswered(answeredRef.current);
      await r.setSetting('notif.answered', answeredRef.current);
      const others = snoozesRef.current.filter((s) => s.key !== item.key && Date.parse(s.at) > now.getTime());
      await saveSnoozes(action === 'snooze' ? [...others, snoozeAgain(item, when, minutes ?? item.snoozeMin ?? notifSettings.snoozeMin)] : others);
      if (inboxRef.current.some((i) => i.id === inboxId(item) && i.unread)) {
        inboxRef.current = markRead(inboxRef.current, inboxId(item));
        setInbox(inboxRef.current);
        await r.setSetting('notif.inbox', inboxRef.current);
      }
      if (action === 'shrink') {
        const t = item.taskId ? find(item.taskId) : undefined;
        if (!t || t.status === 'done') return;
        await persist({ ...t, status: 'progress', updatedAt: now.toISOString() });
        // A session already running is left alone.
        if (focusRun) return;
        const run = startRun(t.minimumVersion ?? t.title, t.id, SHRINK_MIN, now);
        await r.setSetting('focus.active', run);
        setFocusRun(run);
        return;
      }
      // Of the rest, only "confirm" records anything.
      if (action !== 'confirm') return;
      if (item.kind === 'water') await addWater();
      else if (item.kind === 'bedtime') await goToBed();
      else if (item.kind === 'wake') await wakeUpAt(when);
      else if (item.kind === 'office-in') await tap('in');
      else if (item.kind === 'office-out') await tap('out');
      else if (item.kind === 'leave') await startTripAt('home', 'office', travelRef.current.commuteMode, when);
      else if (item.kind === 'due') {
        // Pressing Done on an old reminder must not pay the next one too.
        const about = dueOfKey(item.key);
        if (about && duesRef.current.some((d) => d.id === about.id && d.date === about.date)) await settleDue(about.id, when);
      }
      else if (item.taskId) {
        const t = find(item.taskId);
        if (t && t.status !== 'done') {
          await persist(complete(t, now));
          await finished('task');
        }
      }
    };
    const todayWalks = walkLog[today] ?? [];
    const stepHabits = activeSeries(tasks).map((t) => ({ seriesId: t.seriesId!, title: t.title }));
    const keepWalk = async (start: Date, minutes: number, steps: number | null, metres: number | null = null) => {
      const day = localDay(start);
      const record = { at: start.toISOString(), minutes, steps, ...(metres ? { metres } : {}) };
      const walk = { id: Crypto.randomUUID(), ...record };
      await repo.current!.setSetting(walkKey(day, walk.id), record);
      setWalkLog((log) => ({ ...log, [day]: [...(log[day] ?? []), walk] }));
      await finished('walk');
    };
    const endWalk = async () => {
      await repo.current!.setSetting('walk.active', null);
      setWalkStartedAt(null);
    };
    return {
      syncStatus, syncNow,
      trips, trip, weather: localWeather,
      travel: travelState,
      async setTravel(patch) {
        const next = { ...travelRef.current, ...patch };
        travelRef.current = next;
        setTravelState(next);
        await repo.current!.setSetting('travel.settings', next);
        if (patch.remind && permission === 'undetermined' && notifSettings.enabled) setPermission(await notify.requestPermission());
      },
      startTrip: (from, to, mode) => startTripAt(from, to, mode, new Date()),
      async arrive() {
        const going = tripRef.current;
        if (!going) return null;
        const now = new Date();
        const minutes = (now.getTime() - Date.parse(going.leftAt)) / 60_000;
        await keepActive(null);
        const tracked = await measured('trip');
        if (minutes < 1 || minutes > MAX_TRIP_MIN) return null;
        const km = tracked ?? travelRef.current.distances[routeKey(going.from, going.to)] ?? null;
        const done: Trip = { ...going, id: Crypto.randomUUID(), arrivedAt: now.toISOString(), km };
        await keepTrip(done);
        return done;
      },
      async cancelTrip() {
        await keepActive(null);
        await measured('trip');
      },
      auto,
      async saveNoticedTrip(noticed, mode) {
        const { from, to, leftAt, arrivedAt } = noticed;
        await keepTrip({ id: Crypto.randomUUID(), from, to, mode, leftAt, arrivedAt, km: travelRef.current.distances[routeKey(from, to)] ?? null });
        await auto.dismiss(noticed.key);
      },
      async markNoticedArrival() {
        if (auto.officeArrivedAt === null) return;
        const type = dayType(today, officeRef.current[today], details.officeDays, leaveDays);
        const working = type === 'office' || type === 'wfh' || type === 'half-day' ? type : 'office';
        await saveOfficeDay(today, { type: working, in: clockLabel(new Date(auto.officeArrivedAt).toISOString()) });
        await auto.dismiss(`in:${today}`);
      },
      async removeTrip(id) {
        // Kept with nothing in it, so other phones hear of it.
        const all = await repo.current!.listSettings();
        const key = Object.keys(all).find((k) => k.startsWith('trip:') && k.endsWith(`:${id}`));
        if (key) await repo.current!.setSetting(key, { gone: true });
        tripsRef.current = tripsRef.current.filter((t) => t.id !== id);
        setTrips(tripsRef.current);
      },
      walks: todayWalks,
      steps: daySteps(stepCounts[today], todayWalks),
      stepWeek: Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((day) => ({ day, steps: daySteps(stepCounts[day], walkLog[day] ?? []).steps })),
      walkSettings: walkState,
      stepHabits,
      stepHabit: stepHabits.find((h) => h.seriesId === walkState.habit) ?? null,
      async setStepHabit(seriesId) {
        const next = { ...walkState, habit: seriesId, habitFrom: seriesId ? today : null };
        setWalkState(next);
        await repo.current!.setSetting('walk.settings', next);
      },
      async addStepHabit() {
        const now = new Date().toISOString();
        const seriesId = Crypto.randomUUID();
        await persist({
          id: Crypto.randomUUID(), title: 'Daily walk', projectId: null, status: 'pending', big: false, essential: false, estimateMin: null,
          minimumVersion: null, dueDate: today, workedSec: 0, missed: false, doneMinimum: false, startTime: null, parked: false,
          createdAt: now, completedAt: null, updatedAt: now, repeat: ruleFor('daily', today), seriesId,
        });
        const next = { ...walkState, habit: seriesId, habitFrom: today };
        setWalkState(next);
        await repo.current!.setSetting('walk.settings', next);
      },
      walkStartedAt,
      stepAccess: !canCountSteps() ? 'unavailable' : hasStepAccess() ? 'on' : 'off',
      async setWalkSettings(patch) {
        const next = { ...walkState, ...patch };
        setWalkState(next);
        await repo.current!.setSetting('walk.settings', next);
      },
      async connectSteps() {
        const granted = await askStepAccess();
        if (granted) await readSteps();
        setTick((n) => n + 1);
        return granted;
      },
      canMeasureWalk: canNoticeTrips,
      walkMeasure,
      async setWalkMeasure(on) {
        if (on && !(await askForLocation())) return false;
        setWalkMeasureState(on);
        await repo.current!.setSetting('walk.measure', on);
        return true;
      },
      async startWalk() {
        const at = new Date().toISOString();
        await repo.current!.setSetting('walk.active', at);
        setWalkStartedAt(at);
        if (walkMeasure && !tripRef.current) await measureFor('walk');
      },
      async stopWalk() {
        if (!walkStartedAt) return false;
        const start = new Date(walkStartedAt);
        const now = new Date();
        const minutes = Math.round((now.getTime() - start.getTime()) / 60_000);
        await endWalk();
        const km = await measured('walk');
        if (minutes < 1) return false;
        const counted = await stepsBetween(start, now).catch(() => 0);
        await keepWalk(start, Math.min(minutes, 600), counted > 0 ? counted : null, km ? Math.round(km * 1000) : null);
        return true;
      },
      async cancelWalk() {
        await endWalk();
        await measured('walk');
      },
      async addWalk(minutes) {
        await keepWalk(new Date(Date.now() - minutes * 60_000), minutes, null);
      },
      async removeWalk(id) {
        // Kept with nothing in it, so other phones hear of it.
        await repo.current!.setSetting(walkKey(today, id), { at: new Date().toISOString(), minutes: 0, steps: null });
        setWalkLog((log) => ({ ...log, [today]: (log[today] ?? []).filter((w) => w.id !== id) }));
      },
      drinks, waterMl: totalMl(drinks), waterTarget: easeWater(waterTarget(isHot(localWeather, today) ? { ...waterSettings, hotDay: today } : waterSettings, today, walkedMin(todayWalks)), easePct(freshPlan, today)), waterSettings,
      sleepSettings, inBedSince, nights, alarms, upcoming, answer, addWater, goToBed, wakeUp,
      async removeDrink(id) {
        // The old glass count is cleared as a whole; a drink is kept with nothing in it, so other phones hear of it.
        if (id === 'earlier') await repo.current!.setSetting(`water:${today}`, 0);
        else await repo.current!.setSetting(drinkKey(today, id), { at: new Date().toISOString(), ml: 0 });
        setDrinks((ds) => ds.filter((d) => d.id !== id));
      },
      async setWaterSettings(patch) {
        const next = { ...waterSettings, ...patch };
        setWaterState(next);
        await repo.current!.setSetting('water.settings', next);
      },
      async setSleepSettings(patch) {
        const next = { ...sleepSettings, ...patch };
        setSleepState(next);
        await repo.current!.setSetting('sleep.settings', next);
        if ((patch.bedReminder || patch.wakeReminder) && permission === 'undetermined' && notifSettings.enabled) setPermission(await notify.requestPermission());
      },
      async saveNight(wakeDay, bed, wake) {
        const n = nightFromTimes(wakeDay, bed, wake);
        if (!isNight(n.bedAt, n.wakeAt) || n.wakeAt.getTime() > Date.now()) return false;
        await keepNight(wakeDay, { bedAt: n.bedAt.toISOString(), wakeAt: n.wakeAt.toISOString(), rating: nights[wakeDay]?.rating ?? null });
        return true;
      },
      async rateNight(wakeDay, rating) {
        const night = nights[wakeDay];
        if (night) await keepNight(wakeDay, { ...night, rating });
      },
      async saveAlarm(input) {
        const alarm = scheduleAlarm({ ...input, id: input.id ?? Crypto.randomUUID() }, new Date());
        const next = [...alarms.filter((a) => a.id !== alarm.id), alarm].sort((a, b) => a.time.localeCompare(b.time));
        setAlarms(next);
        await repo.current!.setSetting('alarms', next);
        await finished('alarm');
        if (alarm.on && permission === 'undetermined' && notifSettings.enabled) setPermission(await notify.requestPermission());
      },
      details, places, modules, officeLog, saveOfficeDay,
      restDays: restDays(officeLog, leaveDays),
      clearOfficeDay: async (day) => { await setLeave(day, false); await putOfficeDay(day, null); },
      clockIn: () => tap('in'),
      clockOut: () => tap('out'),
      async setDetails(patch) {
        const next = { ...details, ...patch };
        setDetailsState(next);
        await repo.current!.setSetting('profile.details', next);
        if (patch.officeReminder && permission === 'undetermined' && notifSettings.enabled) setPermission(await notify.requestPermission());
      },
      async savePlace(input) {
        const place = { ...input, id: input.id ?? Crypto.randomUUID() };
        const next = sortPlaces([...places.filter((p) => p.id !== place.id), place]);
        setPlaces(next);
        await repo.current!.setSetting('places', next);
      },
      async removePlace(id) {
        const next = places.filter((p) => p.id !== id);
        setPlaces(next);
        await repo.current!.setSetting('places', next);
      },
      async setModules(patch) {
        const next = { ...modules, ...patch };
        setModulesState(next);
        await repo.current!.setSetting('home.modules', next);
      },
      async setProfileGoals(goals) {
        const next = { doneAt: new Date().toISOString(), skipped: false, ...profile, goals };
        setProfile(next);
        await repo.current!.setSetting('profile.onboarding', next);
      },
      async removeAlarm(id) {
        const next = alarms.filter((a) => a.id !== id);
        setAlarms(next);
        await repo.current!.setSetting('alarms', next);
      },
      async addPhoneDataToAccount() {
        const user = userRef.current;
        if (!user) return;
        await syncer.current!.adopt(user);
        setSyncStatus({ state: 'syncing' });
        await syncNow();
      },
      ready, error, tasks, skips, today, badDay, whatNow, focusRun, focusSessions, thoughts,
      focusToday: focusMinutesOn(focusSessions, today),
      lists: splitTasks(tasks, today),
      top: topReason(skips),
      missed: missedToday(tasks),
      scorecard: scorecard(tasks, skips, today),
      dayRecord,
      async addTask({ title, big = false, essential = false, estimateMin = null, dueDate, repeat = null, startTime = null, projectId = null, minimumVersion = null }) {
        const t = title.trim();
        if (!t) return;
        const now = new Date().toISOString();
        const due = dueDate === undefined ? today : dueDate;
        const first = repeat ? (due ?? today) : due;
        await persist({
          id: Crypto.randomUUID(), title: t, projectId, status: 'pending', big, essential, estimateMin,
          minimumVersion: minimumVersion?.trim() || null, dueDate: first, workedSec: 0, missed: false, doneMinimum: false, startTime, parked: false,
          createdAt: now, completedAt: null, updatedAt: now,
          ...(repeat && first ? { repeat: ruleFor(repeat, first), seriesId: Crypto.randomUUID() } : {}),
        });
        await finished('task-add');
        if (startTime && permission === 'undetermined' && notifSettings.enabled) setPermission(await notify.requestPermission());
      },
      setRepeat: (id, choice) => apply(id, (t, now) => setRepeat(t, choice, { today, now, newSeriesId: Crypto.randomUUID() })),
      dues,
      async saveDue(draft, id) {
        if (!draft.title.trim()) return;
        await keepDue(newDue(id ?? Crypto.randomUUID(), draft, duesRef.current.find((d) => d.id === id)));
        await finished('due');
        if (permission === 'undetermined' && notifSettings.enabled) setPermission(await notify.requestPermission());
      },
      finishDue: (id) => settleDue(id, new Date()),
      async undoDue(id) {
        const due = duesRef.current.find((d) => d.id === id);
        if (!due?.undo) return;
        await keepDue(undoDue(due));
        const paid = billExpenseId(id, due.undo.date);
        if (!(await repo.current!.listExpenses()).some((x) => x.id === paid)) return;
        await repo.current!.deleteExpense(paid, new Date());
        setExpenses((xs) => xs.filter((x) => x.id !== paid));
      },
      async removeDue(id) {
        duesRef.current = duesRef.current.filter((d) => d.id !== id);
        setDues(duesRef.current);
        // Kept empty, so other phones hear of it.
        await repo.current!.setSetting(dueKey(id), null);
      },
      workRun, workEntries, projects,
      async startWork(taskId) {
        const t = find(taskId);
        if (!t || t.status === 'done' || runRef.current?.taskId === taskId) return;
        if (runRef.current) await endRun(find(runRef.current.taskId));
        const now = new Date().toISOString();
        await keepRun({ taskId, startedAt: now });
        await persist({ ...t, status: 'progress', parked: false, missed: false, updatedAt: now });
        // So it can ask "still working?" if the timer is forgotten.
        if (permission === 'undetermined' && notifSettings.enabled) setPermission(await notify.requestPermission());
      },
      async stopWork() {
        const kept = await endRun(runRef.current ? find(runRef.current.taskId) : undefined);
        if (kept) await finished('work');
        return kept;
      },
      async discardWork() { await endRun(runRef.current ? find(runRef.current.taskId) : undefined, false); },
      async addWorkTime(taskId, minutes) {
        const t = find(taskId);
        if (!t || !(minutes >= 1)) return;
        const now = new Date();
        const made = entriesFor({ taskId, startedAt: new Date(now.getTime() - Math.min(minutes, 16 * 60) * 60_000).toISOString() }, t, now, () => Crypto.randomUUID());
        await keepEntries(made);
        await persist({ ...t, workedSec: t.workedSec + made.reduce((n, e) => n + e.seconds, 0), updatedAt: now.toISOString() });
        await finished('work');
      },
      async removeWorkEntry(id) {
        const entry = workEntries.find((e) => e.id === id);
        // Kept empty, so other phones hear of it.
        const key = Object.keys(await repo.current!.listSettings()).find((k) => k.startsWith('work:') && k.endsWith(`:${id}`));
        if (key) await repo.current!.setSetting(key, null);
        setWorkEntries((all) => all.filter((e) => e.id !== id));
        const t = entry ? find(entry.taskId) : undefined;
        if (t && entry) await persist({ ...t, workedSec: Math.max(0, t.workedSec - entry.seconds), updatedAt: new Date().toISOString() });
      },
      async addProject(name, goal) {
        const n = name.trim();
        if (!n || projects.some((p) => p.name.toLowerCase() === n.toLowerCase())) return;
        const next = [...projects, { id: Crypto.randomUUID(), name: n, goal: goal.trim() }];
        setProjects(next);
        await repo.current!.setSetting('work.projects', next);
      },
      async removeProject(id) {
        const next = projects.filter((p) => p.id !== id);
        setProjects(next);
        await repo.current!.setSetting('work.projects', next);
      },
      setTaskProject: (taskId, projectId) => apply(taskId, (t, now) => ({ ...t, projectId, updatedAt: now.toISOString() })),
      setSmallestVersion: (taskId, text) => apply(taskId, (t, now) => ({ ...t, minimumVersion: text.trim() || null, updatedAt: now.toISOString() })),
      async toggleDone(id) {
        const wasDone = find(id)?.status === 'done';
        await apply(id, (t, now) => (t.status === 'done' ? reopen(t, now) : complete(t, now)));
        if (!wasDone && find(id)) await finished('task');
      },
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
        await finished('skip');
      },
      showAnother() {
        if (whatNow) setSkipped((s) => [...s, whatNow.id]);
      },
      async setBadDay(on) {
        // Per day: Bad Day Mode switches itself off tomorrow, so nobody is stuck in it by accident.
        await repo.current!.setSetting(`badDay:${today}`, on);
        setBadDays((d) => [...d.filter((x) => x !== today), ...(on ? [today] : [])]);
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
        await finished('daily');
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
        await finished('focus');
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
        if ((patch.enabled || patch.water) && permission === 'undetermined') setPermission(await notify.requestPermission());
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
        const sent = await notify.sendTest(notifSettings.sound);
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
        await finished('weekly');
      },
      streak: currentStreak(tasks, { leaveDays, badDays }, today, freshPlan?.day),
      protectedDays: [...leaveDays, ...badDays],
      syncPaused,
      async setSyncPaused(on) {
        syncPausedRef.current = on;
        setSyncPausedState(on);
        await repo.current!.setSetting('sync.paused', on);
        if (!on) await syncNow();
      },
      easePct: easePct(freshPlan, today),
      stepGoal: eased(stepGoal(walkState), easePct(freshPlan, today), 100),
      focusGoal: eased(FOCUS_GOAL_MIN, easePct(freshPlan, today), 5),
      async startFresh(keepHabits = []) {
        const now = new Date();
        const plan = planFreshStart(tasks, now, keepHabits);
        for (const t of plan.save) await repo.current!.saveTask(t);
        const byId = new Map(plan.save.map((t) => [t.id, t]));
        // A paused habit whose last record was finished gets a new record.
        const added = plan.save.filter((t) => !tasks.some((x) => x.id === t.id));
        setTasks((ts) => [...ts.map((t) => byId.get(t.id) ?? t), ...added]);
        const begin: FreshPlan = { day: today, habits: keepHabits };
        await repo.current!.setSetting('fresh.plan', begin);
        setFreshPlan(begin);
        setFreshStartDays(null);
        await finished('fresh');
        return plan.parked;
      },
      dismissFreshStart() {
        setFreshStartDays(null);
      },
      onboardingNeeded,
      profileGoals: focusGoals(profile?.goals ?? []),
      async completeOnboarding(answers) {
        const plan = planSetup(answers, { now: new Date(), today, makeId: () => Crypto.randomUUID() });
        for (const t of plan.tasks) await persist(t);
        await this.setModules(plan.modules);
        await this.setWaterSettings(plan.water);
        await repo.current!.setSetting('profile.onboarding', plan.profile);
        setProfile(plan.profile);
        setOnboardingNeeded(false);
        // Last, so the permission prompt on a phone comes after the screen has already moved on.
        await this.setDetails(plan.details);
        await this.setSleepSettings(plan.sleep);
        await this.setTravel(plan.travel);
        await this.setNotifSettings(plan.notif);
      },
      feedback,
      asking,
      async answerAsk(text) {
        if (!asking) return;
        setAsking(null);
        const next = addNote(feedbackRef.current, asking, text, today, new Date());
        if (next !== feedbackRef.current) await keepFeedback(next);
      },
      async setAskQuestions(on) {
        if (!on) setAsking(null);
        await keepFeedback({ ...feedbackRef.current, ask: on });
      },
      countOpen: (part) => keepFeedback(countUse(feedbackRef.current, `open:${part}`, today)),
      remindFeedback: (days) => keepFeedback(remindIn(feedbackRef.current, today, days)),
      account,
      accountConfigured: authService.configured,
      async signUp(email, password) {
        const r = await authService.signUp(email, password);
        if (r.kind === 'signedIn') { await resumeSync(); setAccount({ status: 'in', user: r.user }); }
        return r;
      },
      async signIn(email, password) {
        const r = await authService.signIn(email, password);
        if (r.kind === 'signedIn') { await resumeSync(); setAccount({ status: 'in', user: r.user }); }
        return r;
      },
      googleAvailable: authService.google,
      async signInWithGoogle() {
        const r = await authService.signInWithGoogle();
        if (r.kind === 'signedIn') { await resumeSync(); setAccount({ status: 'in', user: r.user }); }
        return r;
      },
      async signOut() {
        const problem = await authService.signOut();
        if (!problem) await resumeSync();
        return problem;
      },
      async deleteAccount(password) {
        const user = userRef.current;
        if (!user) return 'Sign in first.';
        // Google lets an unlocked phone straight through, so ask for the phone's own lock first.
        if (password === null && (await deviceAuth.supported()) && !(await deviceAuth.authenticate('Confirm to delete your account')).success) {
          return 'Nothing was deleted.';
        }
        const problem = await authService.deleteAccount(user.email, password);
        if (problem) return problem;
        userRef.current = null; // nothing more may sync to it
        await syncer.current!.forget(user.id);
        setAccount({ status: 'out' });
        return null;
      },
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
      loadSettings: () => repo.current!.listSettings(),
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
        await finished('expense');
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
        await finished('pause');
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
    };
  }, [ready, error, tasks, skips, today, badDay, trips, trip, travelState, weather, drinks, walkLog, stepCounts, walkState, walkStartedAt, walkMeasure, readSteps, tick, waterSettings, sleepSettings, inBedSince, nights, alarms, details, places, modules, officeLog, upcoming, skipped, dayRecord, focusRun, focusSessions, thoughts, notifSettings, leaveDays, inbox, snoozes, permission, expenses, pauses, money, weekly, freshStartDays, freshPlan, badDays, syncPaused, lock, lockSupported, locked, profile, onboardingNeeded, account, persist, syncStatus, syncNow, auto, feedback, asking]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

