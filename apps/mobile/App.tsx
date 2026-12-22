import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { PlanSheet } from './src/components/PlanSheet';
import { QuickAddSheet } from './src/components/QuickAddSheet';
import { SkipSheet } from './src/components/SkipSheet';
import { TaskActionsSheet } from './src/components/TaskActionsSheet';
import { TabBar, type TabKey } from './src/components/TabBar';
import { StoreProvider, useStore } from './src/data/store';
import type { TaskView } from '@reset/core';
import { DailyResetScreen } from './src/screens/DailyResetScreen';
import { FocusScreen } from './src/screens/FocusScreen';
import { FocusSessionScreen } from './src/screens/FocusSessionScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { Placeholder } from './src/screens/Placeholder';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TasksScreen } from './src/screens/TasksScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { color, space } from './src/theme';

function Shell() {
  const store = useStore();
  const [tab, setTab] = useState<TabKey>('home');
  const [adding, setAdding] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [skipId, setSkipId] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [focusOpen, setFocusOpen] = useState(false);
  const [focusNote, setFocusNote] = useState<string | null>(null);
  const [tasksView, setTasksView] = useState<TaskView>('today');
  const goTab = (k: TabKey) => { setTasksOpen(false); setTab(k); };

  if (store.error) {
    return <View style={s.center}><Text style={s.err}>Could not open your data.</Text><Text style={s.errSub}>{store.error}</Text></View>;
  }
  if (!store.ready) {
    return <View style={s.center}><ActivityIndicator color={color.accent} /></View>;
  }
  if (store.focusRun) {
    return (
      <SafeAreaView style={s.root} edges={['top']}>
        <FocusSessionScreen onDone={(min) => { setFocusNote(min > 0 ? `Logged ${min} min of focus.` : 'Session ended. Under half a minute is not logged.'); setFocusOpen(true); setTasksOpen(false); setTab('home'); }} />
      </SafeAreaView>
    );
  }
  if (focusOpen) {
    return (
      <SafeAreaView style={s.root} edges={['top']}>
        <FocusScreen notice={focusNote} onBack={() => { setFocusOpen(false); setFocusNote(null); }} />
      </SafeAreaView>
    );
  }
  if (resetOpen) {
    return (
      <SafeAreaView style={s.root} edges={['top']}>
        <DailyResetScreen onClose={() => setResetOpen(false)} />
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <View style={{ flex: 1 }}>
        {tab === 'home' && tasksOpen && <TasksScreen initialView={tasksView} onBack={() => setTasksOpen(false)} onWhy={setSkipId} onMenu={setMenuId} />}
        {tab === 'home' && !tasksOpen && <HomeScreen onAdd={() => setAdding(true)} onOpenTasks={() => { setTasksView('today'); setTasksOpen(true); }} onWhy={setSkipId} onReset={() => setResetOpen(true)} onFocus={() => setFocusOpen(true)} />}
        {tab === 'today' && <TodayScreen onPlan={setPlanId} onReviewTomorrow={() => { setTasksView('tomorrow'); setTasksOpen(true); setTab('home'); }} />}
        {tab === 'insights' && <Placeholder overline="Patterns, not verdicts" title="Insights" note="Insights need a few days of data first. They arrive in M2." />}
        {tab === 'settings' && <SettingsScreen />}
      </View>
      <TabBar active={tab} onChange={goTab} onAdd={() => setAdding(true)} />
      <QuickAddSheet visible={adding} onClose={() => setAdding(false)} />
      <PlanSheet taskId={planId} onClose={() => setPlanId(null)} />
      <SkipSheet taskId={skipId} onClose={() => setSkipId(null)} />
      <TaskActionsSheet taskId={menuId} onClose={() => setMenuId(null)} onWhy={setSkipId} />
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: color.bg, padding: space.xl, gap: space.sm },
  err: { fontSize: 17, fontWeight: '600', color: color.text },
  errSub: { color: color.text2 },
});
