import { WEEKLY_GOALS, blockerTip, changeOptions, deltaLabel, focusLabel, habitsKept, inr, rangeLabel, toggleGoal, type WeekSummary } from '@reset/core';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Chip, Icon, Overline } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

function Stat({ label, value, note, tone }: { label: string; value: string; note: string | null; tone?: 'ok' | 'warn' }) {
  return (
    <Card style={s.stat}>
      <Text style={s.small}>{label}</Text>
      <Text style={s.statValue}>{value}</Text>
      {note ? <Chip tone={tone} label={note} /> : <Text style={s.small}> </Text>}
    </Card>
  );
}

/** Weekly Reset: your week in short, what got in the way, one change, and next week's focus. */
export function WeeklyResetScreen({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const store = useStore();
  const [sum, setSum] = useState<WeekSummary | null>(null);
  const [change, setChange] = useState<string | null>(null);
  const [goals, setGoals] = useState<string[]>(store.weekly?.goals ?? store.profileGoals);
  const [finished, setFinished] = useState(false);

  useEffect(() => { void store.loadWeekSummary().then(setSum); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!sum) return <View style={s.page} />;
  const kept = habitsKept(store.tasks, sum.start, sum.end, store.today, store.protectedDays);

  if (finished) {
    return (
      <ScrollView style={s.page} contentContainerStyle={[s.content, { justifyContent: 'center', flexGrow: 1 }]}>
        <View style={s.mark}><Icon name="check" size={30} tint="#fff" /></View>
        <Text style={s.h1} accessibilityRole="header">Weekly Reset done</Text>
        <Text style={s.sub}>Next week is set. Your pick shows on Home all week.</Text>
        <Button label="Back to Home" onPress={onDone} />
      </ScrollView>
    );
  }

  const options = changeOptions(sum);
  const sample = sum.days === 7 ? 'the full week' : `${sum.days} ${sum.days === 1 ? 'day' : 'days'} so far`;
  const chosen = options.find((o) => o.id === change) ?? null;

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close Weekly Reset" style={s.back} hitSlop={8}><Icon name="x" size={24} /></Pressable>
      <View style={{ gap: 4 }}>
        <Text style={s.h1} accessibilityRole="header">Your week in short</Text>
        <Text style={s.sub}>{rangeLabel(sum.start, sum.end)} · {sample}</Text>
      </View>

      <View style={s.grid}>
        <Stat label="Tasks done" value={String(sum.done)} note={deltaLabel(sum.done, sum.prev.done)} tone={sum.done > sum.prev.done ? 'ok' : undefined} />
        {kept.due ? <Stat label="Routines kept" value={`${Math.round((kept.done / kept.due) * 100)}%`} note={`${kept.done} of ${kept.due} done`} /> : null}
        <Stat label="Focus" value={focusLabel(sum.focusMin)} note={deltaLabel(sum.focusMin, sum.prev.focusMin, ' min')} tone={sum.focusMin > sum.prev.focusMin ? 'ok' : undefined} />
        <Stat label="Spent" value={inr(sum.spent)} note={`of ${inr(store.money.weeklyLimit)} limit`} tone={sum.spent > store.money.weeklyLimit * 0.85 ? 'warn' : undefined} />
        <Stat label="Days closed" value={`${sum.closedDays} of ${sum.days}`} note={sum.avgEnergy !== null ? `energy ${sum.avgEnergy} of 5` : null} />
      </View>

      <Card style={s.row}>
        <View style={s.iconBox}><Icon name="help-circle" size={20} /></View>
        <View style={{ flex: 1, gap: 4 }}>
          <Overline>Biggest blocker</Overline>
          {sum.blocker ? (
            <>
              <Text style={s.strong}>{sum.blocker.reason} · {sum.blocker.count} {sum.blocker.count === 1 ? 'skip' : 'skips'} of {sum.skipped}</Text>
              <Text style={s.small}>{blockerTip(sum.blocker.reason)}{sum.blocker.count < 3 ? ' This is a small sample, so treat it as a hint.' : ''}</Text>
            </>
          ) : (
            <>
              <Text style={s.strong}>Nothing logged</Text>
              <Text style={s.small}>No skips this week, so nothing to fix. Keep what works.</Text>
            </>
          )}
        </View>
      </Card>

      <View style={{ gap: space.sm }}>
        <Overline>One change for next week</Overline>
        <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
          {options.map((o) => (
            <Pressable key={o.id} onPress={() => setChange(o.id)} accessibilityRole="radio" accessibilityState={{ selected: change === o.id }} accessibilityLabel={o.label} style={[s.opt, change === o.id && s.optOn]}>
              <View style={[s.radio, change === o.id && s.radioOn]}>{change === o.id ? <Icon name="check" size={12} tint="#fff" /> : null}</View>
              <Text style={s.optText}>{o.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={{ gap: space.sm }}>
        <Overline>Next week's focus · pick up to 3</Overline>
        <View style={s.pills} accessibilityRole="group">
          {WEEKLY_GOALS.map((g) => (
            <Pressable key={g} onPress={() => setGoals((x) => toggleGoal(x, g))} accessibilityRole="checkbox" accessibilityState={{ checked: goals.includes(g) }} accessibilityLabel={g} style={[s.pill, goals.includes(g) && s.pillOn]}>
              <Text style={[s.pillText, goals.includes(g) && { color: '#fff' }]}>{g}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Button label="Finish Weekly Reset" onPress={async () => { await store.finishWeeklyReset(chosen, goals); setFinished(true); }} />
      <Text style={[s.small, { textAlign: 'center' }]}>Picking nothing is fine. You can finish without choosing.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 32, maxWidth: 600, width: '100%', alignSelf: 'center' },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  h1: { fontSize: font.title, fontWeight: '700', color: color.text, letterSpacing: -0.3 },
  sub: { fontSize: font.body, color: color.text2 },
  small: { fontSize: font.small, color: color.text2 },
  strong: { fontSize: font.body, fontWeight: '600', color: color.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  stat: { flexBasis: '47%', flexGrow: 1, gap: 6 },
  statValue: { fontSize: 24, fontWeight: '700', color: color.text },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  iconBox: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  opt: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, padding: space.md, borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border },
  optOn: { borderColor: color.accent, borderWidth: 2 },
  optText: { flex: 1, fontSize: font.body, color: color.text },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: color.border, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: color.accent, borderColor: color.accent },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: color.muted },
  pillOn: { backgroundColor: color.accent },
  pillText: { fontSize: 14, fontWeight: '600', color: color.text },
  mark: { width: 64, height: 64, borderRadius: 32, backgroundColor: color.ok, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});
