import { addDays, bedtimeBefore, clockLabel, dayLabel, durationLabel, isFreeDay, sleepStats, sleptMin, type SleepNight } from '@reset/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { BackButton, Button, Card, Icon, Overline, Pills, ScreenTitle } from '../components/ui';
import { TimePicker } from '../components/TimeStepper';
import { canUseClockApp, setClockAlarm } from '../data/clockAlarm';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const CONSISTENCY = { steady: 'Steady', uneven: 'A bit uneven', irregular: 'Irregular' } as const;

export function SleepScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const s = store.sleepSettings;
  const last = store.nights[store.today];
  const tonight = bedtimeBefore(addDays(store.today, 1), s, store.restDays, store.details.officeDays);
  const week = Array.from({ length: 7 }, (_, i) => addDays(store.today, -i));
  const recorded = week.map((d) => store.nights[d]).filter((n): n is SleepNight => !!n);
  const stats = sleepStats(recorded, s.goalMin);
  const [editDay, setEditDay] = useState<string | null>(null);
  const [bed, setBed] = useState('23:00');
  const [wake, setWake] = useState(s.wakeTime);
  const [note, setNote] = useState<string | null>(null);

  const edit = (day: string) => {
    const n = store.nights[day];
    setBed(n ? clockLabel(n.bedAt) : clockLabel(tonight.toISOString()));
    setWake(n ? clockLabel(n.wakeAt) : s.wakeTime);
    setEditDay(day);
    setNote(null);
  };
  const save = async () => {
    if (!editDay) return;
    if (await store.saveNight(editDay, bed, wake)) setEditDay(null);
    else setNote('Those times do not make a night yet. Check them: between 30 minutes and 18 hours, and not in the future.');
  };
  const up = async () => {
    if (!(await store.wakeUp())) { edit(store.today); setNote('The bedtime tap was too long ago or too short. Set the times here.'); }
  };
  const clockAlarm = async () => {
    const day = addDays(store.today, 1);
    const free = isFreeDay(day, store.restDays, store.details.officeDays);
    setNote((await setClockAlarm(free ? s.freeWakeTime : s.wakeTime, 'RE:SET wake up')) ? null : 'Could not open the clock app. Set the alarm there yourself.');
  };

  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <BackButton onPress={onBack} />
      <ScreenTitle overline="Health" title="Sleep" />

      <View style={st.hero}>
        <Overline light>{store.inBedSince ? 'In bed' : 'Tonight'}</Overline>
        <Text style={st.heroTitle}>{store.inBedSince ? `Since ${clockLabel(store.inBedSince)}` : `Be in bed by ${clockLabel(tonight.toISOString())}`}</Text>
        <Text style={st.heroSub}>{store.inBedSince ? 'Sleep well. Tap when you get up.' : `For ${durationLabel(s.goalMin)} of sleep before you wake.`}</Text>
        {store.inBedSince
          ? <Button kind="onDark" icon="sun" label="I'm up" onPress={up} />
          : <Button kind="onDark" icon="moon" label="Going to bed" onPress={store.goToBed} />}
      </View>

      <Card>
        <Overline>Last night</Overline>
        {last ? (
          <>
            <Text style={st.big}>{durationLabel(sleptMin(last))} <Text style={st.of}>of {durationLabel(s.goalMin)}</Text></Text>
            <Text style={st.small}>{clockLabel(last.bedAt)} to {clockLabel(last.wakeAt)}, less 15 minutes to fall asleep.</Text>
            <Text style={st.small}>How did it feel? 1 is poor, 5 is great.</Text>
            <Pills label="Sleep rating" value={last.rating ?? null} onChange={(v) => store.rateNight(store.today, v)} options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))} />
          </>
        ) : <Text style={st.small}>Nothing recorded yet.</Text>}
        {editDay !== store.today ? <Button kind="soft" label={last ? 'Fix the times' : 'Add last night'} onPress={() => edit(store.today)} /> : null}
      </Card>

      {editDay ? (
        <Card>
          <Overline>{`Night ending ${dayLabel(editDay, store.today)}`}</Overline>
          <TimePicker label="Went to bed" value={bed} onChange={setBed} />
          <TimePicker label="Got up" value={wake} onChange={setWake} />
          <Button label="Save night" onPress={save} />
          <Button kind="soft" label="Cancel" onPress={() => { setEditDay(null); setNote(null); }} />
        </Card>
      ) : null}
      {note ? <Text style={st.small} accessibilityLiveRegion="polite">{note}</Text> : null}

      <Card style={{ gap: space.xs }}>
        <Overline>Last 7 days</Overline>
        {week.map((d) => {
          const n = store.nights[d];
          return (
            <Pressable key={d} onPress={() => edit(d)} accessibilityRole="button" accessibilityLabel={`${dayLabel(d, store.today)}: ${n ? durationLabel(sleptMin(n)) : 'not recorded'}. Edit`} style={st.night}>
              <Text style={[st.body, { width: 92 }]}>{dayLabel(d, store.today)}</Text>
              <Text style={[st.small, { flex: 1 }]}>{n ? `${clockLabel(n.bedAt)} to ${clockLabel(n.wakeAt)}` : 'Not recorded'}</Text>
              <Text style={st.body}>{n ? durationLabel(sleptMin(n)) : ''}</Text>
              <Icon name="edit-2" size={14} tint={color.text2} />
            </Pressable>
          );
        })}
        {stats.nights ? (
          <View style={st.stats}>
            <Text style={st.small}>Average {durationLabel(stats.avgMin)} over {stats.nights} {stats.nights === 1 ? 'night' : 'nights'}.</Text>
            <Text style={st.small}>{stats.debtMin ? `${durationLabel(stats.debtMin)} short of your goal in those nights.` : 'No sleep owed in those nights.'}</Text>
            <Text style={st.small}>{stats.consistency ? `Bed and wake times: ${CONSISTENCY[stats.consistency].toLowerCase()}.` : 'Three nights are needed to say how steady your times are.'}</Text>
          </View>
        ) : null}
      </Card>

      <Card>
        <Overline>Your schedule</Overline>
        <Text style={st.small}>Sleep goal</Text>
        <Pills label="Sleep goal" value={s.goalMin} onChange={(v) => store.setSleepSettings({ goalMin: v })} options={[390, 420, 450, 480, 510, 540].map((m) => ({ value: m, label: durationLabel(m) }))} />
        <TimePicker label="Wake on office days" value={s.wakeTime} onChange={(v) => store.setSleepSettings({ wakeTime: v })} />
        <TimePicker label="Wake on days off and leave days" value={s.freeWakeTime} onChange={(v) => store.setSleepSettings({ freeWakeTime: v })} />
        <View style={st.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={st.body}>Wind-down reminder</Text>
            <Text style={st.small}>{s.windDownMin} minutes before bedtime</Text>
          </View>
          <Switch value={s.bedReminder} onValueChange={(v) => store.setSleepSettings({ bedReminder: v })} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="Wind-down reminder" />
        </View>
        <View style={st.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={st.body}>Wake reminder</Text>
            <Text style={st.small}>One alert at your wake time. It does not keep ringing</Text>
          </View>
          <Switch value={s.wakeReminder} onValueChange={(v) => store.setSleepSettings({ wakeReminder: v })} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="Wake reminder" />
        </View>
        {(s.bedReminder || s.wakeReminder) && !store.notifSettings.enabled ? <Text style={st.small}>Notifications are off, so these will not arrive.</Text> : null}
        {canUseClockApp ? <Button kind="soft" icon="clock" label="Set tomorrow's alarm in the clock app" onPress={clockAlarm} /> : null}
      </Card>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  hero: { backgroundColor: color.accent, borderRadius: radius.xl, padding: space.xl, gap: space.sm },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '600' },
  heroSub: { color: 'rgba(255,255,255,0.75)', fontSize: font.small },
  big: { fontSize: 28, fontWeight: '700', color: color.text },
  of: { fontSize: font.body, fontWeight: '500', color: color.text2 },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  night: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  stats: { gap: 2, borderTopWidth: 1, borderTopColor: color.border, paddingTop: space.sm, marginTop: space.xs },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
});
