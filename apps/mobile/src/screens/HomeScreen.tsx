import { bigThree, missedToday, pickWhatNow, type Task } from '@reset/core';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { seedTasks } from '../data/seed';
import { color, font, radius, space } from '../theme';

const TODAY = '2026-12-21'; // M1: replace with the device date

export function HomeScreen() {
  const [tasks, setTasks] = useState<Task[]>(seedTasks);
  const [badDay, setBadDay] = useState(false);

  const now = useMemo(() => pickWhatNow(tasks, { badDay, today: TODAY }), [tasks, badDay]);
  const big = useMemo(() => bigThree(tasks, { badDay }), [tasks, badDay]);
  const missed = useMemo(() => missedToday(tasks), [tasks]);

  const toggle = (id: string) =>
    setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, status: t.status === 'done' ? 'pending' : 'done' } : t)));

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <Text style={s.overline}>Monday 21 December</Text>
      <Text style={s.title}>Good evening</Text>

      <View style={s.hero}>
        <Text style={s.heroOver}>WHAT NOW</Text>
        <Text style={s.heroTitle}>{now ? now.title : 'Nothing needs you right now'}</Text>
        {now?.minimumVersion ? <Text style={s.heroSub}>Smallest version: {now.minimumVersion}</Text> : null}
      </View>

      <Text style={s.h2}>Today's Big 3</Text>
      <View style={s.card}>
        {big.map((t) => (
          <Pressable key={t.id} onPress={() => toggle(t.id)} style={s.row} accessibilityRole="checkbox" accessibilityState={{ checked: t.status === 'done' }}>
            <View style={[s.box, t.status === 'done' && s.boxOn]} />
            <Text style={[s.rowText, t.status === 'done' && s.done]}>{t.title}</Text>
          </Pressable>
        ))}
      </View>

      {missed.length > 0 ? (
        <View style={[s.card, s.warn]}>
          <Text style={s.warnTitle}>{missed.length} missed today</Text>
          <Text style={s.warnSub}>{missed.map((t) => t.title).join(' · ')}</Text>
        </View>
      ) : null}

      <View style={[s.card, s.rowBetween]}>
        <View style={{ flex: 1 }}>
          <Text style={s.rowText}>Bad Day Mode</Text>
          <Text style={s.small}>Essentials only, streaks protected</Text>
        </View>
        <Switch value={badDay} onValueChange={setBadDay} trackColor={{ true: color.accent }} />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: 64, gap: space.md },
  overline: { fontSize: 12, letterSpacing: 0.6, color: color.text2, textTransform: 'uppercase' },
  title: { fontSize: font.title, fontWeight: '700', color: color.text },
  hero: { backgroundColor: color.accent, borderRadius: radius.xl, padding: space.xl, gap: space.sm },
  heroOver: { color: 'rgba(255,255,255,0.65)', fontSize: 12, letterSpacing: 0.8 },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '600' },
  heroSub: { color: 'rgba(255,255,255,0.75)', fontSize: font.small },
  h2: { fontSize: font.h2, fontWeight: '600', color: color.text, marginTop: space.sm },
  card: { backgroundColor: color.surface, borderRadius: radius.lg, padding: space.lg, gap: space.md, borderWidth: 1, borderColor: color.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  box: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: color.border },
  boxOn: { backgroundColor: color.ok, borderColor: color.ok },
  rowText: { fontSize: font.body, color: color.text, flexShrink: 1 },
  done: { color: color.text2, textDecorationLine: 'line-through' },
  small: { fontSize: font.small, color: color.text2 },
  warn: { backgroundColor: color.warnSoft, borderColor: color.warnSoft },
  warnTitle: { fontWeight: '600', color: '#7A5410' },
  warnSub: { color: '#7A5410', fontSize: font.small },
});
