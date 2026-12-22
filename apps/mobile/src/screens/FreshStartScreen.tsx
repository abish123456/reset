import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Icon, type IconName } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

/** A gentle restart after time away. Open tasks are parked, never deleted, and nothing is judged. */
export function FreshStartScreen({ onClose }: { onClose: () => void }) {
  const store = useStore();
  const [parked, setParked] = useState<number | null>(null);
  const days = store.freshStartDays;
  const n = store.freshStartCount;

  if (parked !== null) {
    return (
      <ScrollView style={s.page} contentContainerStyle={[s.content, { justifyContent: 'center', flexGrow: 1 }]}>
        <View style={s.mark}><Icon name="check" size={30} tint="#fff" /></View>
        <Text style={s.h1} accessibilityRole="header">A clean slate</Text>
        <Text style={s.sub}>{parked === 0 ? 'Nothing was open, so nothing needed parking.' : `${parked} ${parked === 1 ? 'task is' : 'tasks are'} parked and safe. You can bring any back from Tasks.`} Pick up to three things for today whenever you are ready.</Text>
        <Button label="Go to Home" onPress={onClose} />
      </ScrollView>
    );
  }

  const rows: Array<{ icon: IconName; title: string; sub: string }> = [
    { icon: 'inbox', title: n === 0 ? 'No open tasks to park' : `${n} open ${n === 1 ? 'task moves' : 'tasks move'} to Parked`, sub: 'Kept for later. Nothing is deleted.' },
    { icon: 'rotate-ccw', title: 'Missed marks are cleared', sub: 'Old reminders stop. Today starts clean.' },
    { icon: 'target', title: 'Pick up to 3 things for today', sub: 'Everything else can wait.' },
    { icon: 'shield', title: 'Your history stays', sub: 'Focus time, expenses and past days are untouched.' },
  ];

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <Pressable onPress={() => { store.dismissFreshStart(); onClose(); }} accessibilityRole="button" accessibilityLabel="Close" style={s.back} hitSlop={8}><Icon name="x" size={24} /></Pressable>
      <View style={{ alignItems: 'center', gap: space.md }}>
        <View style={s.mark}><Icon name="refresh-cw" size={28} tint="#fff" /></View>
        <Text style={[s.h1, { textAlign: 'center' }]} accessibilityRole="header">Welcome back. Let's make today easy.</Text>
        <Text style={[s.sub, { textAlign: 'center' }]}>{days ? `It's been ${days} days. ` : ''}Nothing is lost and nothing is judged. Here is how we restart.</Text>
      </View>
      <Card style={{ padding: 0, gap: 0 }}>
        {rows.map((r) => (
          <View key={r.title} style={s.trow}>
            <View style={s.iconBox}><Icon name={r.icon} size={20} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.strong}>{r.title}</Text>
              <Text style={s.small}>{r.sub}</Text>
            </View>
          </View>
        ))}
      </Card>
      <Button label="Start fresh" onPress={async () => setParked(await store.startFresh())} />
      <Button kind="soft" label="Not now" onPress={() => { store.dismissFreshStart(); onClose(); }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.lg, paddingBottom: 32, maxWidth: 520, width: '100%', alignSelf: 'center' },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  h1: { fontSize: 26, fontWeight: '700', color: color.text, letterSpacing: -0.3 },
  sub: { fontSize: font.body, color: color.text2 },
  small: { fontSize: font.small, color: color.text2 },
  strong: { fontSize: font.body, fontWeight: '600', color: color.text },
  trow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  iconBox: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  mark: { width: 64, height: 64, borderRadius: 32, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});
