import { clockLabel, dayLabel, distanceLabel, distanceM, measuredM, stepGoal, stride, suggestedGoal, walkedMin, walkingMin } from '@reset/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { BackButton, Button, Card, Icon, NumberField, Overline, Pills, ScreenTitle } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const count = (n: number) => n.toLocaleString('en-IN');

export function WalkScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const [note, setNote] = useState<string | null>(null);
  const goal = store.stepGoal;
  const { steps, from } = store.steps;
  const step = stride(store.walkSettings, store.details.heightCm);
  const suggested = suggestedGoal(store.stepWeek.slice(0, -1).map((d) => d.steps));
  const goingMin = store.walkStartedAt ? Math.max(0, Math.floor((Date.now() - Date.parse(store.walkStartedAt)) / 60_000)) : 0;

  const toggle = async () => {
    setNote(null);
    if (!store.walkStartedAt) await store.startWalk();
    else if (!(await store.stopWalk())) setNote('That was under a minute, so it was not kept.');
  };

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <BackButton onPress={onBack} />
      <ScreenTitle overline="Health" title="Walking" />

      <Card>
        <Text style={s.big} accessibilityLiveRegion="polite">{count(steps)} <Text style={s.of}>of {count(goal)} steps</Text></Text>
        <View style={s.bar}><View style={[s.fill, { width: `${Math.min(1, steps / goal) * 100}%` }]} /></View>
        {steps >= goal ? <Text style={s.ok}>Goal reached.</Text> : null}
        <Text style={s.small}>About {distanceLabel(distanceM(steps, step.cm))} · about {walkingMin(steps)} min of walking</Text>
        <Text style={s.small}>{from === 'phone' ? 'Counted by this phone.' : 'From the walks you timed or added.'}</Text>
        {measuredM(store.walks) > 0 ? <Text style={s.small}>Measured by location today: {distanceLabel(measuredM(store.walks))}.</Text> : null}
        {store.walkStartedAt ? <Text style={s.body}>Walking for {goingMin} min, since {clockLabel(store.walkStartedAt)}</Text> : null}
        {store.canMeasureWalk ? (
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={s.body}>Measure distance</Text>
              <Text style={s.small}>{store.walkStartedAt ? 'Change this between walks.' : 'Uses your location while a walk runs, and shows a notification.'}</Text>
            </View>
            <Switch value={store.walkMeasure} disabled={!!store.walkStartedAt} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="Measure walk distance"
              onValueChange={async (v) => { setNote((await store.setWalkMeasure(v)) ? null : 'Location was not allowed, so distance stays an estimate.'); }} />
          </View>
        ) : null}
        <Button icon={store.walkStartedAt ? 'square' : 'play'} label={store.walkStartedAt ? 'Stop walk' : 'Start walk'} onPress={() => void toggle()} />
        {store.walkStartedAt ? <Button kind="soft" label="Cancel this walk" onPress={() => void store.cancelWalk()} /> : null}
        {note ? <Text style={s.small}>{note}</Text> : null}
      </Card>

      <Card style={{ gap: space.sm }}>
        <Overline>Walking habit</Overline>
        {store.stepHabit ? (
          <>
            <Text style={s.body}>“{store.stepHabit.title}” is ticked off by itself when you reach {count(goal)} steps.</Text>
            <Button kind="soft" label="Stop ticking it" onPress={() => void store.setStepHabit(null)} />
          </>
        ) : (
          <>
            <Text style={s.small}>Have a habit ticked off for you when you reach {count(goal)} steps, counted or from walks you time.</Text>
            <Button kind="soft" icon="plus" label="Add a daily walking habit" onPress={() => void store.addStepHabit()} />
            {store.stepHabits.length ? (
              <>
                <Text style={s.small}>Or use one you already have:</Text>
                <Pills label="Habit" value={null} options={store.stepHabits.map((h) => ({ value: h.seriesId, label: h.title }))} onChange={(id: string) => void store.setStepHabit(id)} />
              </>
            ) : null}
          </>
        )}
      </Card>

      {store.stepAccess === 'off' ? (
        <Card>
          <Overline>Count steps automatically</Overline>
          <Text style={s.small}>Android keeps the count itself. RE:SET only reads it, and it starts from the time you allow it.</Text>
          <Button kind="soft" icon="activity" label="Allow steps" onPress={async () => { setNote((await store.connectSteps()) ? null : 'Not allowed. You can still time walks or add them by hand.'); }} />
        </Card>
      ) : null}
      {store.stepAccess === 'unavailable' ? (
        <Card><Text style={s.small}>Automatic step counting needs the app on an Android 14 or later phone. Here you can time walks or add them by hand.</Text></Card>
      ) : null}

      <Card>
        <Overline>Add a walk by hand</Overline>
        <Pills label="Add a walk" value={null} onChange={(m: number) => void store.addWalk(m)} options={[10, 20, 30, 60].map((m) => ({ value: m, label: `${m} min` }))} />
        {store.walks.map((w) => (
          <View key={w.id} style={s.walk}>
            <Text style={s.body}>{w.minutes} min</Text>
            <Text style={[s.small, { flex: 1 }]}>{clockLabel(w.at)}{w.steps ? ` · ${count(w.steps)} steps` : ''}{w.metres ? ` · ${distanceLabel(w.metres)} measured` : ''}</Text>
            <Pressable onPress={() => store.removeWalk(w.id)} accessibilityRole="button" accessibilityLabel={`Remove ${w.minutes} minute walk`} style={s.remove}><Icon name="x" size={18} tint={color.text2} /></Pressable>
          </View>
        ))}
        {store.walks.length ? <Text style={s.small}>{walkedMin(store.walks)} min of walks today. This also counts towards your water target.</Text> : null}
      </Card>

      <Card style={{ gap: space.sm }}>
        <Overline>Last 7 days</Overline>
        {[...store.stepWeek].reverse().map((d) => (
          <View key={d.day} style={s.row}>
            <Text style={[s.small, { flex: 1 }]}>{dayLabel(d.day, store.today)}</Text>
            <Text style={[s.body, d.steps >= goal && { color: color.ok, fontWeight: '600' }]}>{count(d.steps)}</Text>
          </View>
        ))}
      </Card>

      <Card>
        <Overline>Goal and stride</Overline>
        <NumberField label="Daily goal" unit="steps" min={500} max={50000} value={store.walkSettings.goal} onSave={(v) => store.setWalkSettings({ goal: v })} />
        {suggested && suggested !== stepGoal(store.walkSettings) ? <Button kind="soft" label={`Use ${count(suggested)}, a little over your usual`} onPress={() => store.setWalkSettings({ goal: suggested })} /> : null}
        <NumberField label="Your stride, if you have measured it" unit="cm" min={30} max={150} value={store.walkSettings.strideCm} onSave={(v) => store.setWalkSettings({ strideCm: v })} />
        <Text style={s.small}>
          Distance uses {step.cm} cm a step, {step.from === 'own' ? 'your own figure' : step.from === 'height' ? 'worked out from your height' : 'a usual figure until you add your height'}. To measure it, walk 10 normal steps and divide the distance by 10.
        </Text>
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  big: { fontSize: 28, fontWeight: '700', color: color.text },
  of: { fontSize: font.body, fontWeight: '500', color: color.text2 },
  bar: { height: 8, borderRadius: radius.md, backgroundColor: color.muted, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: color.ok },
  ok: { fontSize: font.small, color: color.ok, fontWeight: '600' },
  walk: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
});
