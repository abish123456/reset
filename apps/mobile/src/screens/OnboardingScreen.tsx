import { JUST_START, NUDGES, ONBOARDING_GOALS, starterSteps, toggleOnboardingGoal, type Nudge } from '@reset/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Icon, Overline, type IconName } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const GOAL_INFO: Record<string, { icon: IconName; hint: string }> = {
  'Focus and work': { icon: 'target', hint: 'Tasks, deep work' },
  Money: { icon: 'credit-card', hint: 'Spending, budgets' },
  'Health and energy': { icon: 'droplet', hint: 'Water, movement, meals' },
  'Study and reading': { icon: 'book', hint: 'Sessions, progress' },
  'Sleep and routine': { icon: 'moon', hint: 'Bedtime, wake-up' },
  [JUST_START]: { icon: 'play', hint: 'Three simple basics' },
};

/** First run: what do you want to fix, which tiny steps to start with, and how much should RE:SET nudge you. */
export function OnboardingScreen() {
  const store = useStore();
  const [step, setStep] = useState(0);
  const [goals, setGoals] = useState<string[]>([]);
  const [kept, setKept] = useState<string[]>([]);
  const [nudge, setNudge] = useState<Nudge>('gentle');
  const [busy, setBusy] = useState(false);

  const steps = starterSteps(goals);

  const next = () => {
    if (step === 0) setKept(starterSteps(goals).map((x) => x.id)); // start with all of them kept
    setStep(step + 1);
  };
  const finish = async () => {
    if (busy) return;
    setBusy(true);
    try { await store.completeOnboarding({ goals, stepIds: kept, nudge }); } finally { setBusy(false); }
  };
  const skip = async () => { if (!busy) { setBusy(true); try { await store.skipOnboarding(); } finally { setBusy(false); } } };

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <View style={s.progress} accessible accessibilityLabel={`Step ${step + 1} of 3`}>
        {[0, 1, 2].map((i) => <View key={i} style={[s.seg, i <= step && s.segOn]} />)}
      </View>
      <Overline>{`Step ${step + 1} of 3`}</Overline>

      {step === 0 ? (
        <>
          <View style={{ gap: 4 }}>
            <Text style={s.h1} accessibilityRole="header">What do you want to fix first?</Text>
            <Text style={s.sub}>Pick up to three. We will start with only what you need, and you can add the rest later.</Text>
          </View>
          <View style={s.grid} accessibilityRole="group">
            {ONBOARDING_GOALS.map((g) => {
              const on = goals.includes(g);
              return (
                <Pressable key={g} onPress={() => setGoals((x) => toggleOnboardingGoal(x, g))} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={g} style={[s.goal, on && s.goalOn]}>
                  <View style={[s.iconBox, on && { backgroundColor: color.accent }]}><Icon name={GOAL_INFO[g]!.icon} size={20} tint={on ? '#fff' : color.text} /></View>
                  <Text style={s.strong}>{g}</Text>
                  <Text style={s.small}>{GOAL_INFO[g]!.hint}</Text>
                  {on ? <View style={s.tick}><Icon name="check" size={12} tint="#fff" /></View> : null}
                </Pressable>
              );
            })}
          </View>
          <Text style={[s.small, { textAlign: 'center' }]}>{goals.includes(JUST_START) ? 'Starting simple' : `${goals.length} of 3 selected`}</Text>
          <Button label="Continue" onPress={next} disabled={goals.length === 0} />
        </>
      ) : null}

      {step === 1 ? (
        <>
          <View style={{ gap: 4 }}>
            <Text style={s.h1} accessibilityRole="header">Your first small steps</Text>
            <Text style={s.sub}>Each one is small on purpose, and has an even smaller version for a rough day. Untick anything you do not want.</Text>
          </View>
          <View style={{ gap: space.sm }} accessibilityRole="group">
            {steps.map((st) => {
              const on = kept.includes(st.id);
              return (
                <Pressable key={st.id} onPress={() => setKept((k) => (on ? k.filter((x) => x !== st.id) : [...k, st.id]))} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={st.title} style={[s.stepRow, on && s.goalOn]}>
                  <View style={[s.box, on && { backgroundColor: color.accent, borderColor: color.accent }]}>{on ? <Icon name="check" size={14} tint="#fff" /> : null}</View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.strong}>{st.title}</Text>
                    <Text style={s.small}>{st.estimateMin} min · Smaller version: {st.minimumVersion}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Text style={[s.small, { textAlign: 'center' }]}>{kept.length === 0 ? 'Nothing picked. You can add your own tasks any time.' : `${kept.length} ${kept.length === 1 ? 'step' : 'steps'} for today. The first is your Big 3.`}</Text>
          <Button label="Continue" onPress={next} />
          <Button label="Back" kind="soft" onPress={() => setStep(0)} />
        </>
      ) : null}

      {step === 2 ? (
        <>
          <View style={{ gap: 4 }}>
            <Text style={s.h1} accessibilityRole="header">How should RE:SET nudge you?</Text>
            <Text style={s.sub}>Nudges are never more than three per task. You can change this any time in Settings.</Text>
          </View>
          <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
            {NUDGES.map((n) => {
              const on = nudge === n.id;
              return (
                <Pressable key={n.id} onPress={() => setNudge(n.id)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={n.label} style={[s.stepRow, on && s.goalOn]}>
                  <View style={[s.radio, on && { borderColor: color.accent }]}>{on ? <View style={s.radioDot} /> : null}</View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.strong}>{n.label}</Text>
                    <Text style={s.small}>{n.hint}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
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
  content: { padding: space.lg, paddingTop: space.xl, gap: space.md, paddingBottom: 32, maxWidth: 560, width: '100%', alignSelf: 'center' },
  progress: { flexDirection: 'row', gap: 6 },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.border },
  segOn: { backgroundColor: color.accent },
  h1: { fontSize: 26, fontWeight: '700', color: color.text, letterSpacing: -0.3 },
  sub: { fontSize: font.body, color: color.text2 },
  small: { fontSize: font.small, color: color.text2 },
  strong: { fontSize: font.body, fontWeight: '600', color: color.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  goal: { flexGrow: 1, flexBasis: '46%', minWidth: 140, gap: 4, padding: space.lg, borderRadius: radius.lg, backgroundColor: color.surface, borderWidth: 1.5, borderColor: color.border },
  goalOn: { borderColor: color.accent },
  iconBox: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  tick: { position: 'absolute', top: 10, right: 10, width: 20, height: 20, borderRadius: 10, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, minHeight: 64, borderRadius: radius.lg, backgroundColor: color.surface, borderWidth: 1.5, borderColor: color.border },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: color.text2, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: color.text2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: color.accent },
  skip: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  skipText: { fontSize: font.body, color: color.text2, textDecorationLine: 'underline' },
});
