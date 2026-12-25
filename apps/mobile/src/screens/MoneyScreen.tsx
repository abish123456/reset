import { billsThisWeek, byCategory, expensesOn, hasGoal, hms, inr, limitState, pauseEnded, pauseLeftSec } from '@reset/core';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Columns, useContentWidth } from '../components/Columns';
import { ExpenseSheet, MoneySetupSheet, PauseSheet } from '../components/MoneySheets';
import { Button, Card, Chip, Icon, ScreenTitle, type IconName } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const ICON: Record<string, IconName> = { Transport: 'navigation', Groceries: 'shopping-cart', Shopping: 'shopping-bag', Bills: 'file-text', Health: 'heart', Fun: 'smile' };

/** A clock that ticks every second, only while something needs it. */
export function useNow(active: boolean): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

export function Bar({ pct, tone }: { pct: number; tone: 'ok' | 'warn' }) {
  return (
    <View style={s.barTrack} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
      <View style={[s.barFill, { width: `${pct}%`, backgroundColor: tone === 'warn' ? color.warn : color.ok }]} />
    </View>
  );
}

export function MoneyScreen({ onBack, onOpenPause }: { onBack: () => void; onOpenPause: (id: string) => void }) {
  const store = useStore();
  const [adding, setAdding] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [setup, setSetup] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const width = useContentWidth();
  const waiting = store.waitingPauses;
  const now = useNow(waiting.length > 0);
  const week = limitState(store.spentWeek, store.money.weeklyLimit);
  const day = limitState(store.spentToday, store.money.dailyLimit);
  const todays = expensesOn(store.expenses, store.today);
  const bills = billsThisWeek(store.expenses, store.today);
  const cats = byCategory(store.expenses, store.today);
  const m = store.money;

  return (
    <ScrollView style={s.page} contentContainerStyle={[s.content, width]}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={s.back} hitSlop={8}><Icon name="chevron-left" size={22} /></Pressable>
      <ScreenTitle overline="This week" title="Money" right={<Button label="Add" icon="plus" onPress={() => setAdding(true)} />} />

      {notice ? <Card style={{ backgroundColor: color.okSoft, borderColor: color.okSoft }}><Text style={{ color: color.ok, fontWeight: '600' }}>{notice}</Text></Card> : null}

      <Columns
        main={<>
      <Card>
        <View style={s.between}>
          <View>
            <Text style={s.small}>Spent this week</Text>
            <Text style={s.big} accessibilityLabel={`Spent this week ${inr(store.spentWeek)}`}>{inr(store.spentWeek)}</Text>
          </View>
          <Chip tone={week.tone} label={`${week.rawPct}% of ${inr(m.weeklyLimit)}`} />
        </View>
        <Bar pct={week.pct} tone={week.tone} />
        <Text style={s.small}>Today {inr(store.spentToday)} of {inr(m.dailyLimit)}{day.rawPct >= 100 ? ' · over your daily limit' : day.tone === 'warn' ? ' · close to your daily limit' : ''}</Text>
        {bills > 0 ? <Text style={s.small}>Bills paid this week {inr(bills)}, not counted in your limits</Text> : null}
      </Card>

      <Card style={{ padding: 0, gap: 0 }}>
        <Text style={s.h3}>Today</Text>
        {todays.length === 0 ? <Text style={s.empty}>No expenses yet. Try “chai 20” in Quick add.</Text> : todays.map((e) => (
          <View key={e.id} style={s.trow}>
            <View style={s.iconBox}><Icon name={ICON[e.category] ?? 'coffee'} size={18} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.rowText}>{e.title}</Text>
              <Text style={s.small}>{e.category} · {e.pay}</Text>
            </View>
            <Text style={s.strong}>{inr(e.amount)}</Text>
            <Pressable onPress={() => store.removeExpense(e.id)} accessibilityRole="button" accessibilityLabel={`Delete ${e.title}, ${inr(e.amount)}`} hitSlop={8}><Icon name="x" size={18} tint={color.text2} /></Pressable>
          </View>
        ))}
      </Card>

        </>}
        side={<>
      {waiting.map((p) => {
        const ended = pauseEnded(p, now);
        return (
          <Pressable key={p.id} onPress={() => onOpenPause(p.id)} accessibilityRole="button" accessibilityLabel={`${p.title}, ${inr(p.amount)}, ${ended ? 'ready to decide' : `${hms(pauseLeftSec(p, now))} left`}. Open`}>
            <Card style={s.pauseRow}>
              <View style={s.iconBox}><Icon name="shopping-bag" size={20} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.strongLeft}>{p.title}</Text>
                <Text style={s.small}>{inr(p.amount)} · {ended ? 'ready to decide' : `cooling off, ${hms(pauseLeftSec(p, now))} left`}</Text>
              </View>
              <Chip tone={ended ? 'ok' : 'warn'} label={ended ? 'Decide' : 'Paused'} />
            </Card>
          </Pressable>
        );
      })}
      <Button kind="soft" icon="pause-circle" label="Pause a purchase" onPress={() => setPausing(true)} />

      <Card>
        <Text style={s.h3flat}>By category today</Text>
        {cats.length === 0 ? <Text style={s.small}>Nothing yet</Text> : cats.map((c) => (
          <View key={c.category} style={s.between}><Text style={s.rowText}>{c.category}</Text><Text style={s.strong}>{inr(c.total)}</Text></View>
        ))}
      </Card>

      <Card>
        {hasGoal(m) ? (
          <>
            <View style={s.between}><Text style={s.h3flat}>{m.goalName}</Text><Text style={s.small}>{inr(m.goalSaved)} of {inr(m.goalTarget)}</Text></View>
            <Bar pct={Math.min(100, (m.goalSaved / m.goalTarget) * 100)} tone="ok" />
          </>
        ) : <Text style={s.small}>Add a savings goal and paused purchases can move money towards it.</Text>}
        <Text style={s.small}>{store.keptThisMonth > 0 ? `Pausing has kept ${inr(store.keptThisMonth)} in your pocket this month.` : 'Money you decide not to spend after a pause is counted here.'}</Text>
        <Pressable onPress={() => setSetup(true)} accessibilityRole="button" accessibilityLabel="Limits and goal" style={s.linkRow}><Text style={s.link}>Limits and goal</Text><Icon name="chevron-right" size={16} tint={color.text2} /></Pressable>
      </Card>

      <ExpenseSheet visible={adding} onClose={() => setAdding(false)} />
      <PauseSheet visible={pausing} onClose={() => setPausing(false)} onStarted={(t) => setNotice(`${t} is paused for 24 hours. We will remind you.`)} />
      {setup ? <MoneySetupSheet visible onClose={() => setSetup(false)} /> : null}
        </>}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 32, maxWidth: 720, width: '100%', alignSelf: 'center' },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  big: { fontSize: 32, fontWeight: '700', color: color.text, letterSpacing: -0.5 },
  small: { fontSize: font.small, color: color.text2 },
  barTrack: { height: 8, borderRadius: radius.pill, backgroundColor: color.muted, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: radius.pill },
  h3: { fontSize: font.h2, fontWeight: '600', color: color.text, paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: 4 },
  h3flat: { fontSize: font.h2, fontWeight: '600', color: color.text },
  empty: { fontSize: font.small, color: color.text2, padding: space.lg, paddingTop: space.sm },
  trow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 56 },
  iconBox: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  rowText: { fontSize: font.body, color: color.text },
  strong: { fontSize: font.body, fontWeight: '700', color: color.text },
  strongLeft: { fontSize: font.body, fontWeight: '600', color: color.text },
  pauseRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36 },
  link: { fontSize: font.small, color: color.text, fontWeight: '600' },
});
