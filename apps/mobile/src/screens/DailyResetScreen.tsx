import { LATER_DAYS, LEFTOVER_CHOICES, addDays, durationLabel, inr, leftovers, localDay, sleptMin, travelTotals, workedMin, suggestPriorities, volumeLabel, type LeftoverChoice } from '@reset/core';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DatePicker } from '../components/DatePicker';
import { Button, Card, Icon, Overline } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const CHOICE_LABEL: Record<LeftoverChoice, string> = { tomorrow: 'Tomorrow', later: 'Pick a day', park: 'Park', drop: 'Drop' };
type Energy = 1 | 2 | 3 | 4 | 5;

/** The evening ritual: how today went, where the leftovers go, then tomorrow's Big 3. About two minutes. */
export function DailyResetScreen({ onClose }: { onClose: () => void }) {
  const store = useStore();
  const [step, setStep] = useState<1 | 2>(1);
  const [choices, setChoices] = useState<Record<string, LeftoverChoice>>({});
  const [dates, setDates] = useState<Record<string, string>>({});
  const [win, setWin] = useState('');
  const [energy, setEnergy] = useState<Energy | null>(null);
  const [priorities, setPriorities] = useState<string[]>(['', '', '']);
  const [saving, setSaving] = useState(false);
  const open = useMemo(() => leftovers(store.tasks, store.today), [store.tasks, store.today]);
  // Habits need no decision: they come back by themselves.
  const left = useMemo(() => open.filter((t) => !t.repeat), [open]);
  const habits = open.length - left.length;
  const sc = store.scorecard;
  const travelled = travelTotals(store.trips.filter((t) => localDay(new Date(t.leftAt)) === store.today)).minutes;
  const atWork = workedMin(store.officeLog[store.today]);

  if (store.dayRecord) return <DayClosed onClose={onClose} />;

  const next = () => {
    const sug = suggestPriorities(store.tasks, choices, store.today);
    setPriorities([sug[0] ?? '', sug[1] ?? '', sug[2] ?? '']);
    setStep(2);
  };
  const finish = async () => {
    if (saving) return;
    setSaving(true);
    try { await store.closeDay({ choices, dates, win, energy, priorities }); } finally { setSaving(false); }
  };
  const firstMove = priorities[0]?.trim()
    ? (store.tasks.find((t) => t.title.trim().toLowerCase() === priorities[0]!.trim().toLowerCase())?.minimumVersion ?? `${priorities[0]!.trim()} (5 min)`)
    : null;

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <View style={s.top}>
        <Pressable onPress={step === 1 ? onClose : () => setStep(1)} accessibilityRole="button" accessibilityLabel={step === 1 ? 'Close' : 'Back'} style={s.iconBtn}>
          <Icon name={step === 1 ? 'x' : 'chevron-left'} size={24} />
        </Pressable>
        <Text style={s.topTitle}>Daily Reset</Text>
        <View style={s.iconBtn} />
      </View>
      <View style={s.prog} accessibilityLabel={`Step ${step} of 2`}>
        <View style={[s.progBar, s.progOn]} /><View style={[s.progBar, step === 2 && s.progOn]} />
      </View>

      {step === 1 ? (
        <>
          <View style={{ gap: 4 }}>
            <Text style={s.h1} accessibilityRole="header">How did today go?</Text>
            <Text style={s.sub}>About 2 minutes. Nothing here is a score against you.</Text>
          </View>
          <Card>
            <View style={s.stats}>
              <Stat n={sc.done} label="Done" tint={color.ok} />
              <Stat n={sc.skipped} label="Skipped" tint={color.text2} />
              <Stat n={sc.missed} label="Missed" tint={color.bad} />
            </View>
            <View style={s.hr} />
            {store.modules.water ? (
              <View style={s.rowBetween}>
                <Text style={s.sub}>Water</Text>
                <Text style={s.value}>{volumeLabel(store.waterMl)} of {volumeLabel(store.waterTarget.ml)}</Text>
              </View>
            ) : null}
            {store.modules.focus ? (
              <View style={s.rowBetween}>
                <Text style={s.sub}>Focus time</Text>
                <Text style={s.value}>{store.focusToday} of {store.focusGoal} min</Text>
              </View>
            ) : null}
            {store.steps.steps ? (
              <View style={s.rowBetween}>
                <Text style={s.sub}>Steps</Text>
                <Text style={s.value}>{store.steps.steps.toLocaleString('en-IN')}</Text>
              </View>
            ) : null}
            {travelled ? (
              <View style={s.rowBetween}>
                <Text style={s.sub}>Travel</Text>
                <Text style={s.value}>{durationLabel(travelled)}</Text>
              </View>
            ) : null}
            {atWork !== null ? (
              <View style={s.rowBetween}>
                <Text style={s.sub}>At work</Text>
                <Text style={s.value}>{durationLabel(atWork)}</Text>
              </View>
            ) : null}
            {store.nights[store.today] ? (
              <View style={s.rowBetween}>
                <Text style={s.sub}>Sleep last night</Text>
                <Text style={s.value}>{durationLabel(sleptMin(store.nights[store.today]!))}</Text>
              </View>
            ) : null}
            {store.modules.money ? (
              <View style={s.rowBetween}>
                <Text style={s.sub}>Spent</Text>
                <Text style={s.value}>{inr(store.spentToday)} of {inr(store.money.dailyLimit)}</Text>
              </View>
            ) : null}
          </Card>

          <Overline>{`Still open · ${left.length}`}</Overline>
          {left.length ? left.map((t) => {
            const pick = choices[t.id] ?? 'tomorrow';
            return (
              <Card key={t.id} style={{ gap: space.sm }}>
                <Text style={s.taskTitle}>{t.title}</Text>
                <View style={s.seg} accessibilityRole="radiogroup">
                  {LEFTOVER_CHOICES.map((c) => (
                    <Pressable key={c} onPress={() => setChoices((m) => ({ ...m, [t.id]: c }))} accessibilityRole="radio" accessibilityState={{ selected: pick === c }} accessibilityLabel={`${CHOICE_LABEL[c]} for ${t.title}`} style={[s.segBtn, pick === c && s.segOn]}>
                      <Text style={[s.segText, pick === c && { color: '#fff' }]}>{CHOICE_LABEL[c]}</Text>
                    </Pressable>
                  ))}
                </View>
                {pick === 'later' ? (
                  <DatePicker value={dates[t.id] ?? addDays(store.today, LATER_DAYS)} today={store.today} onChange={(day) => { if (day > store.today) setDates((m) => ({ ...m, [t.id]: day })); }} />
                ) : null}
                {pick === 'drop' ? <Text style={s.hint}>Dropped tasks leave your lists.</Text> : null}
              </Card>
            );
          }) : <Card><Text style={s.sub}>{habits ? 'Nothing here needs a decision.' : 'Nothing left open. Nicely done.'}</Text></Card>}
          {habits ? <Text style={s.hint}>{habits === 1 ? '1 repeating task is' : `${habits} repeating tasks are`} not listed: repeating tasks come back by themselves.</Text> : null}
          <Button label="Next · Set up tomorrow" onPress={next} />
        </>
      ) : (
        <>
          <View style={{ gap: 4 }}>
            <Text style={s.h1} accessibilityRole="header">Set up tomorrow</Text>
            <Text style={s.sub}>Choose up to three priorities and your first move.</Text>
          </View>
          <Card>
            <Overline>Today's win</Overline>
            <TextInput value={win} onChangeText={setWin} placeholder="One thing that went well" placeholderTextColor={color.text2} style={s.field} multiline accessibilityLabel="Today's win" />
            <View style={s.hr} />
            <Overline>Energy today</Overline>
            <View style={s.energy}>
              {([1, 2, 3, 4, 5] as const).map((n) => (
                <Pressable key={n} onPress={() => setEnergy(energy === n ? null : n)} accessibilityRole="radio" accessibilityState={{ selected: energy === n }} accessibilityLabel={`Energy ${n} of 5`} style={[s.energyBtn, energy === n && s.segOn]}>
                  <Text style={[s.segText, energy === n && { color: '#fff' }]}>{n}</Text>
                </Pressable>
              ))}
            </View>
            <View style={s.rowBetween}><Text style={s.hint}>Low</Text><Text style={s.hint}>High</Text></View>
          </Card>
          <Card>
            <Overline>Tomorrow's Big 3</Overline>
            {priorities.map((p, i) => (
              <View key={i} style={s.priRow}>
                <View style={[s.num, !p.trim() && { backgroundColor: color.muted }]}><Text style={[s.numText, !p.trim() && { color: color.text2 }]}>{i + 1}</Text></View>
                <TextInput
                  value={p} onChangeText={(v) => setPriorities((a) => a.map((x, j) => (j === i ? v : x)))}
                  placeholder="Add a priority" placeholderTextColor={color.text2} style={[s.field, { flex: 1 }]} accessibilityLabel={`Priority ${i + 1}`}
                />
              </View>
            ))}
          </Card>
          {firstMove ? (
            <View style={s.first}>
              <Icon name="play" size={18} tint={color.ok} />
              <View style={{ flex: 1 }}>
                <Text style={s.firstOver}>YOUR FIRST MOVE</Text>
                <Text style={s.firstText}>{firstMove}</Text>
              </View>
            </View>
          ) : null}
          <Button label={saving ? 'Closing…' : 'Close the day'} onPress={finish} disabled={saving} />
          <Text style={[s.hint, { textAlign: 'center' }]}>Open items move to Parked or tomorrow. Nothing you keep is deleted.</Text>
        </>
      )}
    </ScrollView>
  );
}

function Stat({ n, label, tint }: { n: number; label: string; tint: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }} accessible accessibilityLabel={`${n} ${label}`}>
      <Text style={[s.big, { color: tint }]}>{n}</Text>
      <Text style={s.hint}>{label}</Text>
    </View>
  );
}

/** Only calls the streak safe when something was done today. */
function streakLine(days: number, doneToday: boolean): string {
  if (!days) return 'Your plan for tomorrow is set. Rest well.';
  return doneToday
    ? `Your plan for tomorrow is set and your ${days}-day streak is safe. Rest well.`
    : `Your plan for tomorrow is set. One small thing today keeps your ${days}-day streak.`;
}

function DayClosed({ onClose }: { onClose: () => void }) {
  const store = useStore();
  const { dayRecord } = store;
  const picks = dayRecord?.priorities ?? [];
  return (
    <ScrollView style={s.page} contentContainerStyle={[s.content, { alignItems: 'stretch' }]}>
      <View style={{ alignItems: 'center', gap: space.md, paddingTop: 40 }}>
        <View style={s.mark}><Icon name="check" size={30} tint="#fff" /></View>
        <Text style={s.h1} accessibilityRole="header">Day closed</Text>
        <Text style={[s.sub, { textAlign: 'center' }]}>{streakLine(store.streak, store.tasks.some((t) => t.status === 'done' && !!t.completedAt && localDay(new Date(t.completedAt)) === store.today))}</Text>
      </View>
      {picks.length ? (
        <Card>
          <Overline>Tomorrow's Big 3</Overline>
          {picks.map((p, i) => (
            <View key={i} style={s.priRow}><View style={s.num}><Text style={s.numText}>{i + 1}</Text></View><Text style={[s.taskTitle, { flex: 1 }]}>{p}</Text></View>
          ))}
        </Card>
      ) : null}
      <Button label="Back to Home" onPress={onClose} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, gap: space.md, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 16, fontWeight: '600', color: color.text },
  prog: { flexDirection: 'row', gap: 6 },
  progBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.border },
  progOn: { backgroundColor: color.accent },
  h1: { fontSize: 26, fontWeight: '700', color: color.text },
  sub: { fontSize: font.small, color: color.text2 },
  value: { fontSize: font.body, fontWeight: '600', color: color.text },
  hint: { fontSize: 12, color: color.text2 },
  stats: { flexDirection: 'row' },
  big: { fontSize: 32, fontWeight: '700' },
  hr: { height: 1, backgroundColor: color.border },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  taskTitle: { fontSize: font.body, fontWeight: '600', color: color.text },
  seg: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  segBtn: { flexGrow: 1, minHeight: 40, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: color.accent },
  segText: { fontSize: 13, fontWeight: '600', color: color.text },
  field: { fontSize: font.body, color: color.text, backgroundColor: color.muted, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44 },
  energy: { flexDirection: 'row', gap: 8 },
  energyBtn: { flex: 1, minHeight: 44, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  priRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  numText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  first: { flexDirection: 'row', gap: space.md, alignItems: 'center', backgroundColor: color.okSoft, borderRadius: radius.lg, padding: space.md },
  firstOver: { fontSize: 11, letterSpacing: 0.8, fontWeight: '700', color: color.ok },
  firstText: { fontWeight: '600', color: color.text },
  mark: { width: 72, height: 72, borderRadius: 36, backgroundColor: color.ok, alignItems: 'center', justifyContent: 'center' },
});
