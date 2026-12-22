import { elapsedSec, isTimeUp, leftSec, mmss } from '@reset/core';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Button, Icon, Overline } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const SIZE = 264;
const R = 120;
const C = 2 * Math.PI * R;

/** The running timer. Full screen: nothing else competes for attention until you finish. */
export function FocusSessionScreen({ onDone }: { onDone: (minutes: number) => void }) {
  const store = useStore();
  const run = store.focusRun;
  const [now, setNow] = useState(() => new Date());
  const [thought, setThought] = useState('');

  // The clock is derived from timestamps; this only makes the screen redraw each second.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!run) return null;
  const left = leftSec(run, now);
  const up = isTimeUp(run, now);
  const paused = run.pausedAt !== null;
  const frac = run.totalSec > 0 ? left / run.totalSec : 0;
  const finish = async () => onDone(await store.finishFocus());
  const park = async () => {
    await store.parkThought(thought);
    setThought('');
  };
  const parkedCount = store.thoughts.length;

  return (
    <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.topbar}>
          <Pressable onPress={finish} accessibilityRole="button" accessibilityLabel="End session" hitSlop={10}><Icon name="x" size={24} /></Pressable>
          <Text style={s.topTitle}>Focus session</Text>
          <View style={{ width: 24 }} />
        </View>

        <View style={s.center}>
          <Overline>Focusing on</Overline>
          <Text style={s.task} accessibilityRole="header">{run.title}</Text>
          <View style={s.pill}><Text style={s.pillText}>Just start · {Math.round(run.totalSec / 60)} minutes</Text></View>
        </View>

        <View style={s.ring} accessible accessibilityLabel={up ? 'Time is up' : `${mmss(left)} left${paused ? ', paused' : ''}`}>
          <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={color.border} strokeWidth={12} />
            <Circle
              cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={up ? color.ok : color.accent} strokeWidth={12} strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - frac)} rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`}
            />
          </Svg>
          <View style={s.ringText} pointerEvents="none">
            <Text style={s.time}>{up ? '00:00' : mmss(left)}</Text>
            <Text style={s.sub}>{up ? 'Time is up' : paused ? 'Paused' : `of ${mmss(run.totalSec)}`}</Text>
          </View>
        </View>

        <Text style={[s.sub, { textAlign: 'center' }]}>
          {up ? `Nice work, ${Math.max(1, Math.round(elapsedSec(run, now) / 60))} minutes. Stop here, or keep going.` : 'When the timer ends, you decide: stop, or keep going.'}
        </Text>

        <View style={s.actions}>
          {up ? (
            <>
              <View style={{ flex: 1 }}><Button kind="soft" label="Keep going · 5 more" onPress={store.keepGoing} /></View>
              <View style={{ flex: 1 }}><Button label="Finish" onPress={finish} /></View>
            </>
          ) : (
            <>
              <Pressable onPress={store.togglePauseFocus} accessibilityRole="button" accessibilityLabel={paused ? 'Resume' : 'Pause'} style={s.round}>
                <Icon name={paused ? 'play' : 'pause'} size={22} />
              </Pressable>
              <View style={{ flex: 1 }}><Button label="Finish session" onPress={finish} /></View>
            </>
          )}
        </View>

        <View style={s.parkRow}>
          <TextInput
            value={thought} onChangeText={setThought} onSubmitEditing={park} returnKeyType="done" blurOnSubmit={false}
            placeholder="Park a thought for later" placeholderTextColor={color.text2} accessibilityLabel="Park a thought" style={s.input}
          />
          <Pressable onPress={park} accessibilityRole="button" accessibilityLabel="Park thought" style={s.round}><Icon name="edit-2" size={20} /></Pressable>
        </View>
        <Text style={[s.cap, { textAlign: 'center' }]}>
          {parkedCount ? `${parkedCount} thought${parkedCount > 1 ? 's' : ''} parked · ` : ''}Reminders are held, urgent ones still come through.
        </Text>
        {__DEV__ ? (
          <Pressable onPress={store.skipAheadFocus} accessibilityRole="button" accessibilityLabel="Skip ahead one minute" style={{ alignItems: 'center' }}>
            <Text style={s.link}>Skip ahead 1 min (dev only)</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, gap: space.lg, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.sm },
  topTitle: { fontSize: font.body, fontWeight: '600', color: color.text },
  center: { alignItems: 'center', gap: 6 },
  task: { fontSize: 24, fontWeight: '700', color: color.text, textAlign: 'center' },
  pill: { backgroundColor: color.muted, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 },
  pillText: { fontSize: 12, color: color.text2, fontWeight: '500' },
  ring: { alignSelf: 'center', width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  ringText: { position: 'absolute', alignItems: 'center' },
  time: { fontSize: 52, fontWeight: '700', color: color.text, fontVariant: ['tabular-nums'] },
  sub: { fontSize: font.small, color: color.text2 },
  cap: { fontSize: 12, color: color.text2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  round: { width: 56, height: 56, borderRadius: 28, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  parkRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: { flex: 1, minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, backgroundColor: color.surface, paddingHorizontal: space.md, fontSize: font.body, color: color.text },
  link: { fontSize: font.small, color: color.text2, textDecorationLine: 'underline' },
});
