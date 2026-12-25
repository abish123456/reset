import { MAX_FRESH_HABITS, activeSeries } from '@reset/core';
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
  const habits = activeSeries(store.tasks).filter((t) => !t.parked);
  // With three or fewer there is nothing to choose, so they start ticked.
  const [keep, setKeep] = useState<string[] | null>(null);
  const kept = keep ?? (habits.length <= MAX_FRESH_HABITS ? habits.map((t) => t.seriesId!) : []);
  const toggle = (id: string) =>
    setKeep(kept.includes(id) ? kept.filter((x) => x !== id) : [...kept, id].slice(-MAX_FRESH_HABITS));
  const paused = kept.length ? habits.length - kept.length : 0;

  if (parked !== null) {
    return (
      <ScrollView style={s.page} contentContainerStyle={[s.content, { justifyContent: 'center', flexGrow: 1 }]}>
        <View style={s.mark}><Icon name="check" size={30} tint="#fff" /></View>
        <Text style={s.h1} accessibilityRole="header">A clean slate</Text>
        <Text style={s.sub}>{parked === 0 ? 'Nothing was open, so nothing needed parking.' : `${parked} ${parked === 1 ? 'task is' : 'tasks are'} parked and safe. You can bring any back from Tasks.`} A new streak starts today, and your targets are at half this week. Pick up to three things whenever you are ready.</Text>
        <Button label="Go to Home" onPress={onClose} />
      </ScrollView>
    );
  }

  const rows: Array<{ icon: IconName; title: string; sub: string }> = [
    { icon: 'inbox', title: n === 0 ? 'No open tasks to park' : `${n} open ${n === 1 ? 'task moves' : 'tasks move'} to Parked`, sub: 'Kept for later, missed marks cleared. Nothing is deleted.' },
    { icon: 'flag', title: 'A new streak begins', sub: 'Your full history stays safe.' },
    { icon: 'target', title: habits.length ? 'Pick the 1 to 3 habits that matter' : 'Pick up to 3 things for today', sub: paused ? `The other ${paused === 1 ? 'habit is' : `${paused} habits are`} paused. Bring back any time from Tasks.` : 'Everything else can wait.' },
    { icon: 'rotate-ccw', title: 'Targets start at 50%', sub: 'Water, steps and focus: 75% next week, then 100%.' },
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
      {habits.length ? (
        <Card style={{ paddingVertical: space.sm, gap: 0 }}>
          {habits.map((t) => {
            const on = kept.includes(t.seriesId!);
            return (
              <Pressable key={t.id} onPress={() => toggle(t.seriesId!)} style={s.habit} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`Keep ${t.title}`}>
                <View style={[s.box, on && s.boxOn]}>{on ? <Icon name="check" size={14} tint="#fff" /> : null}</View>
                <Text style={[s.sub, { color: color.text, flex: 1 }]}>{t.title}</Text>
              </Pressable>
            );
          })}
          {!kept.length ? <Text style={[s.small, { paddingVertical: space.sm }]}>Pick none and all of them carry on.</Text> : null}
        </Card>
      ) : null}
      <Button label="Start fresh" onPress={async () => setParked(await store.startFresh(kept))} />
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
  habit: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: color.border, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: color.ok, borderColor: color.ok },
  mark: { width: 64, height: 64, borderRadius: 32, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});
