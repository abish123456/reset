import { budgetCheck, wantsCheck, hasGoal, hms, inr, pauseEnded, pauseLeftSec, pauseProgress, type PauseTag } from '@reset/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Chip, Icon, Overline } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';
import { Bar, useNow } from './MoneyScreen';

const TAGS: PauseTag[] = ['Need', 'Want', 'Impulse'];

/** A purchase on hold: wait out the 24 hours, ask yourself three questions, then decide. */
export function PauseScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const store = useStore();
  const p = store.pauses.find((x) => x.id === id);
  const waiting = p?.status === 'waiting';
  const now = useNow(!!waiting);
  const [msg, setMsg] = useState<string | null>(null);
  if (!p) return <View style={s.page}><Text style={s.empty}>That purchase is gone.</Text><Button label="Back to Money" onPress={onBack} /></View>;

  const ended = pauseEnded(p, now);
  // A want is measured against the month's wants budget; a need against the week.
  const wants = p.tag !== 'Need' && store.money.wantsBudget > 0;
  const budget = wants ? store.money.wantsBudget : store.money.weeklyLimit;
  const check = (wants ? wantsCheck : budgetCheck)(store.expenses, store.today, budget, p.amount);
  const decide = async (choice: 'skip' | 'save' | 'buy') => {
    const ok = await store.decidePause(p.id, choice);
    if (!ok) { setMsg(choice === 'buy' ? 'You can decide to buy once the 24 hours are up.' : 'Add a savings goal first, under Limits and goal.'); return; }
    onBack();
  };

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to Money" style={s.back} hitSlop={8}><Icon name="chevron-left" size={22} /></Pressable>
      <Text style={s.title} accessibilityRole="header">Purchase Pause</Text>

      <Card>
        <View style={s.between}>
          <View style={s.iconBox}><Icon name="shopping-bag" size={22} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{p.title}</Text>
            <Text style={s.small}>Paused {new Date(p.createdAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</Text>
          </View>
          <Text style={s.price}>{inr(p.amount)}</Text>
        </View>
        <View style={s.hr} />
        <View style={s.tagRow}>
          <Text style={s.small}>This is a</Text>
          {TAGS.map((t) => (
            <Pressable key={t} onPress={() => store.setPauseTag(p.id, t)} disabled={!waiting} accessibilityRole="radio" accessibilityState={{ selected: p.tag === t }} accessibilityLabel={t} style={[s.pill, p.tag === t && s.pillOn]}>
              <Text style={[s.pillText, p.tag === t && { color: '#fff' }]}>{t}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <View style={s.hero}>
        <Overline light>{ended ? 'Cooling off complete' : 'Cooling off'}</Overline>
        <Text style={s.heroTitle} accessibilityLiveRegion="polite">{ended ? 'You can decide now' : `${hms(pauseLeftSec(p, now))} left`}</Text>
        <View style={s.heroTrack}><View style={[s.heroFill, { width: `${Math.round(pauseProgress(p, now) * 100)}%` }]} /></View>
        <Text style={s.heroSub}>{!waiting ? `Decided: ${p.status}.` : ended ? 'Time is up. Take your time, there is no rush to decide.' : 'We will remind you when the time is up.'}</Text>
      </View>

      <Card style={{ padding: 0, gap: 0 }}>
        <Text style={s.h3}>Ask yourself</Text>
        <View style={s.qrow}><Text style={[s.q, { flex: 1 }]}>Still want it after the wait?</Text><Chip tone={ended ? 'ok' : undefined} label={ended ? 'Your call' : 'Not yet'} /></View>
        <View style={s.qrow}><Text style={[s.q, { flex: 1 }]}>Is it in budget?</Text><Chip tone={check.after.tone} label={wants ? `${check.after.rawPct}% of wants` : `${check.after.rawPct}% of the week`} /></View>
        {hasGoal(store.money) ? <View style={s.qrow}><Text style={[s.q, { flex: 1 }]}>What would I give up?</Text><Chip label={store.money.goalName} /></View> : null}
        <View style={{ padding: space.lg, gap: 6 }}>
          <Bar pct={check.after.pct} tone={check.after.tone} />
          <Text style={s.small}>{wants ? 'Wants budget this month' : 'Weekly budget'} {inr(budget)}: {inr(check.spentNow)} used, {inr(check.spentAfter)} if you buy.</Text>
        </View>
      </Card>

      {msg ? <Card tone="warn"><Text style={{ color: '#7A5410' }}>{msg}</Text></Card> : null}
      {waiting ? (
        <View style={{ gap: space.sm }}>
          <Button label={`Skip it · keep ${inr(p.amount)}`} onPress={() => decide('skip')} />
          {hasGoal(store.money) ? <Button kind="soft" label="Move to savings goal" onPress={() => decide('save')} /> : null}
          <Button kind="soft" label={ended ? 'I still want it' : 'I still want it (after cooling off)'} onPress={() => decide('buy')} disabled={!ended} />
        </View>
      ) : <Button kind="soft" label="Back to Money" onPress={onBack} />}
      {waiting && !ended ? <Text style={s.small}>You can skip or save any time. Buying unlocks once the 24 hours are up.</Text> : null}
      {store.keptThisMonth > 0 ? <Text style={[s.small, { textAlign: 'center', color: color.ok }]}>Pauses saved you {inr(store.keptThisMonth)} this month</Text> : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 32, maxWidth: 560, width: '100%', alignSelf: 'center' },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  title: { fontSize: font.title, fontWeight: '700', color: color.text, letterSpacing: -0.3 },
  empty: { padding: space.xl, color: color.text2 },
  between: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  iconBox: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 17, fontWeight: '600', color: color.text },
  price: { fontSize: 17, fontWeight: '700', color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  hr: { height: 1, backgroundColor: color.border },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pill: { minHeight: 36, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: color.muted },
  pillOn: { backgroundColor: color.accent },
  pillText: { fontSize: font.small, fontWeight: '600', color: color.text },
  hero: { backgroundColor: color.accent, borderRadius: radius.xl, padding: space.xl, gap: space.sm },
  heroTitle: { color: '#fff', fontSize: 30, fontWeight: '700' },
  heroTrack: { height: 8, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  heroFill: { height: 8, backgroundColor: '#fff', borderRadius: radius.pill },
  heroSub: { color: 'rgba(255,255,255,0.75)', fontSize: font.small },
  h3: { fontSize: font.h2, fontWeight: '600', color: color.text, paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: 4 },
  qrow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 52 },
  q: { fontSize: font.body, color: color.text },
});
