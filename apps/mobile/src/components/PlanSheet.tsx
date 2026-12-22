import { DAY_START_MIN, STEP_MIN, buildToday, formatDuration, formatTime, suggestSlot, toMinutes } from '@reset/core';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';
import { Button, Icon, Overline } from './ui';

const DURATIONS = [15, 30, 45, 60, 90, 120];
const LAST_START = 24 * 60 - STEP_MIN;

/** Give a task a time today: start (15-minute steps) and how long it should take. */
export function PlanSheet({ taskId, onClose }: { taskId: string | null; onClose: () => void }) {
  const store = useStore();
  const task = taskId ? store.tasks.find((t) => t.id === taskId) : undefined;
  const [start, setStart] = useState(DAY_START_MIN);
  const [dur, setDur] = useState(30);

  const others = () => buildToday(store.tasks, store.skips, store.today).planned.filter((b) => b.taskId !== taskId);
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

  // Start from the task's current time, or the next free slot after now.
  useEffect(() => {
    if (!task) return;
    const d = task.estimateMin ?? 30;
    setDur(d);
    setStart(task.startTime ? toMinutes(task.startTime) : (suggestSlot(others(), d, nowMin()) ?? DAY_START_MIN));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId]);

  if (!task) return <Modal visible={false} transparent />;

  const clash = others().find((b) => start < b.endMin && b.startMin < start + dur);
  const step = (n: number) => setStart((s) => Math.max(0, Math.min(LAST_START, s + n)));
  const nextFree = () => {
    const slot = suggestSlot(others(), dur, nowMin());
    if (slot !== null) setStart(slot);
  };
  const save = async () => { await store.scheduleTask(task.id, formatTime(start), dur); onClose(); };
  const remove = async () => { await store.unscheduleTask(task.id); onClose(); };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.scrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={s.sheet}>
        <View style={s.rowBetween}>
          <View style={{ flex: 1, gap: 4 }}>
            <Overline>{task.title}</Overline>
            <Text style={s.h1} accessibilityRole="header">{task.startTime ? 'Change the time' : 'Plan it'}</Text>
          </View>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close"><Icon name="x" size={22} /></Pressable>
        </View>

        <Overline>Starts at</Overline>
        <View style={s.stepper}>
          <Pressable onPress={() => step(-STEP_MIN)} accessibilityRole="button" accessibilityLabel="15 minutes earlier" style={s.stepBtn}><Icon name="minus" size={20} /></Pressable>
          <Text style={s.time} accessibilityLabel={`Starts at ${formatTime(start)}`}>{formatTime(start)}</Text>
          <Pressable onPress={() => step(STEP_MIN)} accessibilityRole="button" accessibilityLabel="15 minutes later" style={s.stepBtn}><Icon name="plus" size={20} /></Pressable>
        </View>

        <Overline>How long</Overline>
        <View style={s.pills} accessibilityRole="radiogroup">
          {DURATIONS.map((d) => (
            <Pressable key={d} onPress={() => setDur(d)} accessibilityRole="radio" accessibilityState={{ selected: dur === d }} style={[s.pill, dur === d && s.pillOn]}>
              <Text style={[s.pillText, dur === d && { color: '#fff' }]}>{formatDuration(d)}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={[s.note, clash && { color: '#7A5410' }]}>
          {clash ? `Overlaps “${clash.title}” (${formatTime(clash.startMin)} to ${formatTime(clash.endMin)}). You can still keep it.` : `Ends at ${formatTime(Math.min(24 * 60 - 1, start + dur))}. Nothing else is planned then.`}
        </Text>

        <Button kind="soft" icon="clock" label="Next free slot" onPress={nextFree} />
        <Button label={task.startTime ? 'Save time' : 'Schedule'} onPress={save} />
        {task.startTime ? (
          <Pressable onPress={remove} accessibilityRole="button" accessibilityLabel="Remove from the timeline" style={{ alignItems: 'center', paddingVertical: space.sm }}>
            <Text style={s.link}>Remove from the timeline</Text>
          </Pressable>
        ) : null}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: color.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, gap: space.md, paddingBottom: 32, maxWidth: 560, width: '100%', alignSelf: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  h1: { fontSize: 24, fontWeight: '700', color: color.text },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: color.muted, borderRadius: radius.lg, padding: 6 },
  stepBtn: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center' },
  time: { fontSize: 32, fontWeight: '700', color: color.text, fontVariant: ['tabular-nums'] },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill, borderWidth: 1, borderColor: color.border, backgroundColor: color.surface },
  pillOn: { backgroundColor: color.accent, borderColor: color.accent },
  pillText: { fontSize: font.body, color: color.text, fontWeight: '500' },
  note: { fontSize: font.small, color: color.text2 },
  link: { fontSize: font.small, color: color.text, textDecorationLine: 'underline', fontWeight: '500' },
});
