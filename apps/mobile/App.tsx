import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { PlanSheet } from './src/components/PlanSheet';
import { QuickAddSheet } from './src/components/QuickAddSheet';
import { SkipSheet } from './src/components/SkipSheet';
import { TaskActionsSheet } from './src/components/TaskActionsSheet';
import { TabBar, type TabKey } from './src/components/TabBar';
import { Sidebar, WIDE_FROM, type Place } from './src/components/Sidebar';
import { onResponse } from './src/data/notify';
import { StoreProvider, useStore } from './src/data/store';
import type { InboxItem, PlannedNotification, TaskView } from '@reset/core';
import { DailyResetScreen } from './src/screens/DailyResetScreen';
import { AccountScreen } from './src/screens/AccountScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { LockScreen } from './src/screens/LockScreen';
import { FocusScreen } from './src/screens/FocusScreen';
import { FocusSessionScreen } from './src/screens/FocusSessionScreen';
import { NotificationSettingsScreen } from './src/screens/NotificationSettingsScreen';
import { NotificationsScreen, type AlertsTab } from './src/screens/NotificationsScreen';
import { SleepScreen } from './src/screens/SleepScreen';
import { WaterScreen } from './src/screens/WaterScreen';
import { WalkScreen } from './src/screens/WalkScreen';
import { TravelScreen } from './src/screens/TravelScreen';
import { WorkScreen } from './src/screens/WorkScreen';
import { DueScreen } from './src/screens/DueScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { MoneyScreen } from './src/screens/MoneyScreen';
import { PauseScreen } from './src/screens/PauseScreen';
import { InsightsScreen } from './src/screens/InsightsScreen';
import { ExportScreen } from './src/screens/ExportScreen';
import { FreshStartScreen } from './src/screens/FreshStartScreen';
import { WeeklyResetScreen } from './src/screens/WeeklyResetScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { DetailsScreen } from './src/screens/DetailsScreen';
import { HealthScreen } from './src/screens/HealthScreen';
import { OfficeScreen } from './src/screens/OfficeScreen';
import { TasksScreen } from './src/screens/TasksScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { color, space } from './src/theme';

function Shell() {
  const store = useStore();
  const wide = useWindowDimensions().width >= WIDE_FROM;
  const [tab, setTab] = useState<TabKey>('home');
  const [adding, setAdding] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [skipId, setSkipId] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [focusOpen, setFocusOpen] = useState(false);
  const [notifView, setNotifView] = useState<'inbox' | 'settings' | null>(null);
  const [notifFrom, setNotifFrom] = useState<'inbox' | 'settings'>('inbox');
  const [alertsTab, setAlertsTab] = useState<AlertsTab>('inbox');
  const [health, setHealth] = useState<'water' | 'sleep' | 'walk' | null>(null);
  const [moneyOpen, setMoneyOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [officeOpen, setOfficeOpen] = useState(false);
  const [travelOpen, setTravelOpen] = useState(false);
  const [workOpen, setWorkOpen] = useState(false);
  const [dueOpen, setDueOpen] = useState(false);
  const [weeklyOpen, setWeeklyOpen] = useState(false);
  const [freshOpen, setFreshOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [pauseId, setPauseId] = useState<string | null>(null);
  const [focusNote, setFocusNote] = useState<string | null>(null);
  const [tasksView, setTasksView] = useState<TaskView>('today');
  const goTab = (k: TabKey) => { setTasksOpen(false); setTab(k); };
  /** Close whatever is on top, to show one of the main places. */
  const closeAll = () => { setNotifView(null); setHealth(null); setMoneyOpen(false); setResetOpen(false); setWeeklyOpen(false); setExportOpen(false); setAccountOpen(false); setFocusOpen(false); setSettingsOpen(false); setDetailsOpen(false); setOfficeOpen(false); setTravelOpen(false); setWorkOpen(false); setDueOpen(false); };
  const openAlerts = (at: AlertsTab) => { setNotifFrom('inbox'); setAlertsTab(at); setNotifView('inbox'); };

  // Taps on a notification or its buttons (Confirm, Snooze, Skip). The latest store is read through a ref.
  const storeRef = useRef(store);
  storeRef.current = store;
  // On a computer: Ctrl+K, and the computer app's Ctrl+Alt+K from anywhere, which arrives as an event.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const open = () => { if (!storeRef.current.locked && !storeRef.current.onboardingNeeded) setAdding(true); };
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 'k') return;
      e.preventDefault();
      open();
    };
    window.addEventListener('keydown', key);
    window.addEventListener('reset:quickadd', open);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('reset:quickadd', open); };
  }, []);
  const handled = useRef(new Set<string>());
  useEffect(() => {
    if (!store.ready) return;
    return onResponse(async (r) => {
      if (handled.current.has(r.id)) return;
      handled.current.add(r.id);
      const st = storeRef.current;
      const { item, action } = r;
      // Pressed on the alarm screen: just record it.
      if (r.quiet) {
        if (action !== 'open') await st.answer(item, action, r.minutes, r.at);
        return;
      }
      const place = item.kind === 'water' ? 'water' : item.kind === 'bedtime' || item.kind === 'wake' ? 'sleep' : null;
      const office = item.kind === 'office-in' || item.kind === 'office-out';
      if (action !== 'open') void st.answer(item, action);
      if (action === 'skip' && item.taskId && st.tasks.some((t) => t.id === item.taskId)) { closeAll(); goTab('home'); setSkipId(item.taskId); }
      else if (action !== 'snooze' && action !== 'skip' && place) { closeAll(); setHealth(place); }
      else if (action !== 'snooze' && action !== 'skip' && office) { closeAll(); setOfficeOpen(true); }
      else if (action !== 'snooze' && action !== 'skip' && item.kind === 'leave') { closeAll(); setTravelOpen(true); }
      else if (item.kind === 'work') { closeAll(); setWorkOpen(true); }
      else if (action !== 'snooze' && action !== 'skip' && item.kind === 'due') { closeAll(); setDueOpen(true); }
      else if (action === 'open') { closeAll(); openAlerts('inbox'); }
    });
  }, [store.ready]);

  // Once offered, Fresh Start stays open until closed, even after it clears the offer.
  useEffect(() => { if (store.freshStartDays !== null) setFreshOpen(true); }, [store.freshStartDays]);

  const openItem = (item: InboxItem) => {
    void store.markNotifRead(item.id);
    if (item.go === 'reset') { setNotifView(null); setResetOpen(true); }
    else if (item.go === 'weekly') { setNotifView(null); setWeeklyOpen(true); }
    else if (item.go === 'money') { setNotifView(null); setPauseId(null); setMoneyOpen(true); }
    else if (item.go === 'today') { setNotifView(null); goTab('today'); }
    else if (item.go === 'water' || item.go === 'sleep') { setNotifView(null); setHealth(item.go); }
    else if (item.go === 'office') { setNotifView(null); setOfficeOpen(true); }
    else if (item.go === 'travel') { setNotifView(null); setTravelOpen(true); }
    else if (item.go === 'work') { setNotifView(null); setWorkOpen(true); }
    else if (item.go === 'due') { setNotifView(null); setDueOpen(true); }
  };
  const skipItem = (item: PlannedNotification) => {
    void store.answer(item, 'skip');
    // A skipped task also asks what got in the way.
    if (item.taskId) { setNotifView(null); goTab('home'); setSkipId(item.taskId); }
  };

  /** Where the side menu says you are. */
  const place: Place | null = accountOpen || exportOpen || settingsOpen || detailsOpen || weeklyOpen || notifView === 'settings' ? 'settings'
    : notifView === 'inbox' ? 'alerts' : health ? 'health' : travelOpen ? 'travel' : dueOpen ? 'due' : workOpen ? 'work' : officeOpen ? 'office'
    : focusOpen ? 'focus' : moneyOpen ? 'money' : resetOpen ? null : tasksOpen && tab === 'home' ? 'tasks' : tab;
  const go = (p: Place) => {
    closeAll(); setPauseId(null); setFocusNote(null); setTasksOpen(false);
    if (p === 'home' || p === 'today' || p === 'health' || p === 'insights') setTab(p);
    else if (p === 'tasks') { setTab('home'); setTasksView('today'); setTasksOpen(true); }
    else if (p === 'focus') setFocusOpen(true);
    else if (p === 'money') setMoneyOpen(true);
    else if (p === 'work') setWorkOpen(true);
    else if (p === 'due') setDueOpen(true);
    else if (p === 'office') setOfficeOpen(true);
    else if (p === 'travel') setTravelOpen(true);
    else if (p === 'alerts') openAlerts('inbox');
    else setSettingsOpen(true);
  };
  const sheets = (
    <>
      <QuickAddSheet visible={adding} onClose={() => setAdding(false)} />
      <PlanSheet taskId={planId} onClose={() => setPlanId(null)} />
      <SkipSheet taskId={skipId} onClose={() => setSkipId(null)} />
      <TaskActionsSheet taskId={menuId} onClose={() => setMenuId(null)} onWhy={setSkipId} />
    </>
  );
  /** A screen as it is on a phone, or beside the menu on a wide window. */
  const frame = (screen: ReactNode, edges: Edge[] | undefined = ['top']) => (wide ? (
    <SafeAreaView style={s.root}>
      <View style={s.split}>
        <Sidebar active={place} onGo={go} onAdd={() => setAdding(true)} />
        <View style={{ flex: 1 }}>{screen}</View>
      </View>
      {sheets}
    </SafeAreaView>
  ) : (
    <SafeAreaView style={s.root} edges={edges}>{screen}</SafeAreaView>
  ));

  if (store.error) {
    return <View style={s.center}><Text style={s.err}>Could not open your data.</Text><Text style={s.errSub}>{store.error}</Text></View>;
  }
  if (!store.ready) {
    return <View style={s.center}><ActivityIndicator color={color.accent} /></View>;
  }
  if (store.locked) {
    return (
      <SafeAreaView style={s.root} edges={['top', 'bottom']}>
        <LockScreen />
      </SafeAreaView>
    );
  }
  if (store.onboardingNeeded && !accountOpen) {
    return (
      <SafeAreaView style={s.root} edges={['top', 'bottom']}>
        <OnboardingScreen onSignIn={() => setAccountOpen(true)} />
      </SafeAreaView>
    );
  }
  if (freshOpen) {
    return (
      <SafeAreaView style={s.root} edges={['top']}>
        <FreshStartScreen onClose={() => { setFreshOpen(false); setSettingsOpen(false); goTab('home'); }} />
      </SafeAreaView>
    );
  }
  if (accountOpen) {
    if (store.onboardingNeeded) return <SafeAreaView style={s.root} edges={['top']}><AccountScreen onBack={() => setAccountOpen(false)} /></SafeAreaView>;
    return frame(
      <AccountScreen onBack={() => setAccountOpen(false)} />,
    );
  }
  if (exportOpen) {
    return frame(
      <ExportScreen onBack={() => setExportOpen(false)} />,
    );
  }
  if (weeklyOpen) {
    return frame(
      <WeeklyResetScreen onClose={() => setWeeklyOpen(false)} onDone={() => { setWeeklyOpen(false); setSettingsOpen(false); goTab('home'); }} />,
    );
  }
  if (notifView === 'settings') {
    return frame(
      <NotificationSettingsScreen onBack={() => setNotifView(notifFrom === 'inbox' ? 'inbox' : null)} />,
    );
  }
  if (notifView === 'inbox') {
    return frame(
      <NotificationsScreen tab={alertsTab} onTab={setAlertsTab} onBack={() => setNotifView(null)} onSettings={() => { setNotifFrom('inbox'); setNotifView('settings'); }} onOpen={openItem} onSkip={skipItem} />,
    );
  }
  if (health) {
    return frame(
      health === 'water' ? <WaterScreen onBack={() => setHealth(null)} /> : health === 'walk' ? <WalkScreen onBack={() => setHealth(null)} /> : <SleepScreen onBack={() => setHealth(null)} />,
    );
  }
  if (detailsOpen) {
    return frame(
      <DetailsScreen onBack={() => setDetailsOpen(false)} />,
    );
  }
  if (travelOpen && !detailsOpen) {
    return frame(
      <TravelScreen onBack={() => setTravelOpen(false)} onDetails={() => setDetailsOpen(true)} />,
      undefined,
    );
  }

  if (dueOpen) {
    return frame(
      <DueScreen onBack={() => setDueOpen(false)} />,
    );
  }

  if (workOpen) {
    return frame(
      <WorkScreen onBack={() => setWorkOpen(false)} />,
    );
  }

  if (officeOpen) {
    return frame(
      <OfficeScreen onBack={() => setOfficeOpen(false)} onDetails={() => setDetailsOpen(true)} />,
    );
  }
  if (settingsOpen) {
    return frame(
      <SettingsScreen onBack={() => setSettingsOpen(false)} onDetails={() => setDetailsOpen(true)} onNotifications={() => { setNotifFrom('settings'); setNotifView('settings'); }} onWeekly={() => setWeeklyOpen(true)} onFresh={() => setFreshOpen(true)} onExport={() => setExportOpen(true)} onAccount={() => setAccountOpen(true)} />,
    );
  }
  if (store.focusRun) {
    return (
      <SafeAreaView style={s.root} edges={['top']}>
        <FocusSessionScreen onDone={(min) => { setFocusNote(min > 0 ? `Logged ${min} min of focus.` : 'Session ended. Under half a minute is not logged.'); setFocusOpen(true); setTasksOpen(false); setTab('home'); }} />
      </SafeAreaView>
    );
  }
  if (focusOpen) {
    return frame(
      <FocusScreen notice={focusNote} onBack={() => { setFocusOpen(false); setFocusNote(null); }} />,
    );
  }
  if (moneyOpen) {
    return frame(
      pauseId ? <PauseScreen id={pauseId} onBack={() => setPauseId(null)} /> : <MoneyScreen onBack={() => setMoneyOpen(false)} onOpenPause={setPauseId} />,
    );
  }
  if (resetOpen) {
    return frame(
      <DailyResetScreen onClose={() => setResetOpen(false)} />,
    );
  }
  const tabs = (
    <>
        {tab === 'home' && tasksOpen && <TasksScreen initialView={tasksView} onBack={() => setTasksOpen(false)} onWhy={setSkipId} onMenu={setMenuId} />}
        {tab === 'home' && !tasksOpen && <HomeScreen onAdd={() => setAdding(true)} onOpenTasks={() => { setTasksView('today'); setTasksOpen(true); }} onWhy={setSkipId} onReset={() => setResetOpen(true)} onFocus={() => setFocusOpen(true)} onMoney={() => setMoneyOpen(true)} onWeekly={() => setWeeklyOpen(true)} onNotifications={() => openAlerts('inbox')} onComingUp={() => openAlerts('coming')} onSettings={() => setSettingsOpen(true)} onHealth={setHealth} onOffice={() => setOfficeOpen(true)} onTravel={() => setTravelOpen(true)} onWork={() => setWorkOpen(true)} onDue={() => setDueOpen(true)} />}
        {tab === 'health' && <HealthScreen onOpen={setHealth} onDetails={() => setDetailsOpen(true)} />}
        {tab === 'today' && <TodayScreen onOffice={() => setOfficeOpen(true)} onTravel={() => setTravelOpen(true)} onPlan={setPlanId} onReviewTomorrow={() => { setTasksView('tomorrow'); setTasksOpen(true); setTab('home'); }} />}
        {tab === 'insights' && <InsightsScreen onWeekly={() => setWeeklyOpen(true)} />}
    </>
  );
  if (wide) return frame(tabs);
  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <View style={{ flex: 1 }}>{tabs}</View>
      <TabBar active={tab} onChange={goTab} onAdd={() => setAdding(true)} />
      {sheets}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Shell />
        <StatusBar style="dark" />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  split: { flex: 1, flexDirection: 'row' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: color.bg, padding: space.xl, gap: space.sm },
  err: { fontSize: 17, fontWeight: '600', color: color.text },
  errSub: { color: color.text2 },
});
