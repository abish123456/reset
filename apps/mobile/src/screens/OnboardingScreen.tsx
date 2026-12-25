import { NUDGES, SETUP_PARTS, TRAVEL_MODES, type Nudge, type SetupAnswers, type SetupPart, type TravelMode } from '@reset/core';
import { useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { TimeStepper } from '../components/TimeStepper';
import { Button, Card, Icon, NumberField, Overline, Pills, type IconName } from '../components/ui';
import { canFillScreen, canRing, openFullScreenSettings } from '../data/notify';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const ICON: Record<SetupPart, IconName> = { water: 'droplet', sleep: 'moon', walking: 'activity', office: 'briefcase', travel: 'navigation', money: 'credit-card', focus: 'target', work: 'clock', due: 'calendar' };
const modes = TRAVEL_MODES.map(([value, label]) => ({ value, label }));

/** First run. Only the parts you pick are asked about and shown, and every question can be left empty. */
export function OnboardingScreen({ onSignIn }: { onSignIn: () => void }) {
  const store = useStore();
  const [step, setStep] = useState(0);
  const [parts, setParts] = useState<SetupPart[]>([]);
  const [firstTask, setFirstTask] = useState('');
  const [town, setTown] = useState('');
  const [weightKg, setWeight] = useState<number | null>(null);
  const [heightCm, setHeight] = useState<number | null>(null);
  const [wakeTime, setWake] = useState('07:00');
  const [hours, setHours] = useState<SetupAnswers['officeHours']>(null);
  const [travelMin, setTravelMin] = useState<number | null>(null);
  const [commuteMode, setMode] = useState<TravelMode>('motorbike');
  const [nudge, setNudge] = useState<Nudge>('gentle');
  const [picked, setPicked] = useState<Partial<SetupAnswers['reminders']>>({});
  const [busy, setBusy] = useState(false);

  // Coming back from the phone's settings, look again at what was allowed.
  const [, setLooked] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', () => setLooked((n) => n + 1));
    return () => sub.remove();
  }, []);

  const has = (p: SetupPart) => parts.includes(p);
  const toggle = (p: SetupPart) => setParts((x) => (x.includes(p) ? x.filter((y) => y !== p) : [...x, p]));
  // A reminder starts on with gentle reminders, until you say otherwise.
  const on = (k: keyof SetupAnswers['reminders']) => picked[k] ?? nudge === 'gentle';

  const offered = [
    { key: 'water' as const, show: has('water'), label: 'Drink water' },
    { key: 'sleep' as const, show: has('sleep'), label: 'Time for bed' },
    { key: 'office' as const, show: has('office') && !!hours, label: 'Tap In and Out at the office' },
    { key: 'travel' as const, show: has('travel') && !!hours && !!travelMin, label: 'Time to leave' },
  ].filter((r) => r.show);

  const finish = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await store.completeOnboarding({
        parts, firstTask, town, weightKg, heightCm, wakeTime, officeHours: hours, travelMin, commuteMode, nudge,
        reminders: { water: on('water'), sleep: on('sleep'), office: on('office'), travel: on('travel') },
      });
    } finally { setBusy(false); }
  };
  const skip = async () => { if (!busy) { setBusy(true); try { await store.skipOnboarding(); } finally { setBusy(false); } } };

  const field = (label: string, value: string, onChange: (v: string) => void, placeholder: string) => (
    <View style={{ gap: 6 }}>
      <Text style={s.small}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={color.text2} style={s.field} accessibilityLabel={label} />
    </View>
  );

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <View style={s.progress} accessible accessibilityLabel={`Step ${step + 1} of 3`}>
        {[0, 1, 2].map((i) => <View key={i} style={[s.seg, i <= step && s.segOn]} />)}
      </View>
      <Overline>{`Step ${step + 1} of 3`}</Overline>

      {step === 0 ? (
        <>
          <View style={{ gap: 4 }}>
            <Text style={s.h1} accessibilityRole="header">What do you want help with?</Text>
            <Text style={s.sub}>Pick any. Only these will show. Your to-do list is always there, and you can change this later in Settings.</Text>
          </View>
          <View style={s.grid} accessibilityRole="group">
            {SETUP_PARTS.map((p) => (
              <Pressable key={p.id} onPress={() => toggle(p.id)} accessibilityRole="checkbox" accessibilityState={{ checked: has(p.id) }} accessibilityLabel={p.label} style={[s.part, has(p.id) && s.chosen]}>
                <View style={[s.iconBox, has(p.id) && { backgroundColor: color.accent }]}><Icon name={ICON[p.id]} size={20} tint={has(p.id) ? '#fff' : color.text} /></View>
                <Text style={s.strong}>{p.label}</Text>
                <Text style={s.small}>{p.hint}</Text>
              </Pressable>
            ))}
          </View>
          <Button label={parts.length ? 'Continue' : 'Just the to-do list'} onPress={() => setStep(1)} />
          {store.accountConfigured && store.account.status !== 'in' ? <Button kind="soft" label="I already have an account" onPress={onSignIn} /> : null}
        </>
      ) : null}

      {step === 1 ? (
        <>
          <View style={{ gap: 4 }}>
            <Text style={s.h1} accessibilityRole="header">A few quick questions</Text>
            <Text style={s.sub}>Leave any of them empty. You can fill them in later.</Text>
          </View>
          <Card>
            {field('One thing you want to get done today', firstTask, setFirstTask, 'For example, pay the electricity bill')}
          </Card>
          {has('water') || has('travel') ? (
            <Card>
              {field('Your town, for the weather', town, setTown, 'Town or city')}
              <Text style={s.small}>Only the town name is sent to get the weather.</Text>
            </Card>
          ) : null}
          {has('water') || has('walking') ? (
            <Card>
              {has('water') ? <NumberField label="Weight, for your water target" unit="kg" min={25} max={250} value={weightKg} onSave={setWeight} /> : null}
              {has('walking') ? <NumberField label="Height, for walking distance" unit="cm" min={90} max={250} value={heightCm} onSave={setHeight} /> : null}
            </Card>
          ) : null}
          {has('sleep') ? (
            <Card>
              <TimeStepper label="When do you wake up on work days?" value={wakeTime} onChange={setWake} />
            </Card>
          ) : null}
          {has('office') || has('travel') ? (
            <Card>
              {hours ? (
                <>
                  <TimeStepper label="Office starts" value={hours.start} onChange={(v) => setHours({ ...hours, start: v })} />
                  <TimeStepper label="Office ends" value={hours.end} onChange={(v) => setHours({ ...hours, end: v })} />
                </>
              ) : <Button kind="soft" icon="clock" label="Add my office hours" onPress={() => setHours({ start: '09:30', end: '18:30' })} />}
              {has('travel') ? (
                <>
                  <NumberField label="Minutes from home to office" unit="min" min={1} max={600} value={travelMin} onSave={setTravelMin} />
                  <Text style={s.small}>How you usually go</Text>
                  <Pills label="How you usually go" value={commuteMode} onChange={setMode} options={modes} />
                </>
              ) : null}
            </Card>
          ) : null}
          <Button label="Continue" onPress={() => setStep(2)} />
          <Button label="Back" kind="soft" onPress={() => setStep(0)} />
        </>
      ) : null}

      {step === 2 ? (
        <>
          <View style={{ gap: 4 }}>
            <Text style={s.h1} accessibilityRole="header">Reminders</Text>
            <Text style={s.sub}>{canRing ? 'Your phone will ask to allow notifications. Say yes, or nothing can remind you.' : 'You can change this any time in Settings.'}</Text>
          </View>
          <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
            {NUDGES.map((n) => (
              <Pressable key={n.id} onPress={() => { setNudge(n.id); setPicked({}); }} accessibilityRole="radio" accessibilityState={{ selected: nudge === n.id }} accessibilityLabel={n.label} style={[s.choice, nudge === n.id && s.chosen]}>
                <Text style={s.strong}>{n.label}</Text>
                <Text style={s.small}>{n.hint}</Text>
              </Pressable>
            ))}
          </View>
          {nudge !== 'off' && offered.length ? (
            <Card style={{ gap: space.sm }}>
              <Overline>Also remind me</Overline>
              {offered.map((r) => (
                <View key={r.key} style={s.row}>
                  <Text style={[s.body, { flex: 1 }]}>{r.label}</Text>
                  <Switch value={on(r.key)} onValueChange={(v) => setPicked((x) => ({ ...x, [r.key]: v }))} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel={r.label} />
                </View>
              ))}
            </Card>
          ) : null}
          {has('walking') && store.stepAccess !== 'unavailable' ? (
            <Card>
              <Text style={s.small}>Your phone counts steps. RE:SET only reads the count.</Text>
              {store.stepAccess === 'on'
                ? <Text style={s.body}>Steps are allowed.</Text>
                : <Button kind="soft" icon="activity" label="Allow steps" onPress={() => void store.connectSteps()} />}
            </Card>
          ) : null}
          {nudge !== 'off' && !canFillScreen() ? (
            <Card>
              <Text style={s.small}>Lets an alarm take over the screen until you answer it.</Text>
              <Button kind="soft" icon="bell" label="Allow full-screen alarms" onPress={openFullScreenSettings} />
            </Card>
          ) : null}
          {canRing && nudge !== 'off' ? <Text style={s.small}>In your phone's battery settings, let RE:SET run in the background so reminders are not stopped.</Text> : null}
          <Button label={busy ? 'Setting up…' : 'Start RE:SET'} icon="arrow-right" onPress={finish} disabled={busy} />
          <Button label="Back" kind="soft" onPress={() => setStep(1)} />
        </>
      ) : null}

      <Pressable onPress={skip} accessibilityRole="button" accessibilityLabel="Skip for now" style={s.skip} hitSlop={8}>
        <Text style={s.skipText}>Skip for now</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.xl, gap: space.md, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  progress: { flexDirection: 'row', gap: 6 },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.border },
  segOn: { backgroundColor: color.accent },
  h1: { fontSize: 26, fontWeight: '700', color: color.text },
  sub: { fontSize: font.small, color: color.text2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  part: { flexGrow: 1, flexBasis: '45%', backgroundColor: color.surface, borderRadius: radius.lg, borderWidth: 2, borderColor: color.border, padding: space.md, gap: 4 },
  chosen: { borderColor: color.accent },
  iconBox: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  choice: { backgroundColor: color.surface, borderRadius: radius.lg, borderWidth: 2, borderColor: color.border, padding: space.md, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  strong: { fontSize: font.body, fontWeight: '600', color: color.text },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  field: { fontSize: font.body, color: color.text, backgroundColor: color.muted, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44 },
  skip: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  skipText: { fontSize: font.small, color: color.text2, textDecorationLine: 'underline' },
});
