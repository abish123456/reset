import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { QuickAddSheet } from './src/components/QuickAddSheet';
import { TabBar, type TabKey } from './src/components/TabBar';
import { StoreProvider, useStore } from './src/data/store';
import { HomeScreen } from './src/screens/HomeScreen';
import { Placeholder } from './src/screens/Placeholder';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { color, space } from './src/theme';

function Shell() {
  const store = useStore();
  const [tab, setTab] = useState<TabKey>('home');
  const [adding, setAdding] = useState(false);

  if (store.error) {
    return <View style={s.center}><Text style={s.err}>Could not open your data.</Text><Text style={s.errSub}>{store.error}</Text></View>;
  }
  if (!store.ready) {
    return <View style={s.center}><ActivityIndicator color={color.accent} /></View>;
  }
  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <View style={{ flex: 1 }}>
        {tab === 'home' && <HomeScreen onAdd={() => setAdding(true)} />}
        {tab === 'today' && <Placeholder overline="Plan vs reality" title="Today" note="The day timeline arrives in the next M1 step." />}
        {tab === 'insights' && <Placeholder overline="Patterns, not verdicts" title="Insights" note="Insights need a few days of data first. They arrive in M2." />}
        {tab === 'settings' && <SettingsScreen />}
      </View>
      <TabBar active={tab} onChange={setTab} onAdd={() => setAdding(true)} />
      <QuickAddSheet visible={adding} onClose={() => setAdding(false)} />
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
