import { SNOOZE_CHOICES, type Alarm, type SnoozeMin } from '@reset/core';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';
import { TimePicker } from './TimeStepper';
import { Button, Icon, Pills } from './ui';

const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']] as const;

/** Add an alarm, or change one. Mounted only while open, so it starts from the alarm each time. */
export function AlarmSheet({ alarm, onClose }: { alarm: Alarm | null; onClose: () => void }) {
  const store = useStore();
  const { height } = useWindowDimensions();
  const [label, setLabel] = useState(alarm?.label ?? '');
  const [time, setTime] = useState(alarm?.time ?? '08:00');
  const [days, setDays] = useState<number[]>(alarm?.days ?? []);
  const [snoozeMin, setSnooze] = useState<SnoozeMin>(alarm?.snoozeMin ?? store.notifSettings.snoozeMin);

  const save = async () => {
    await store.saveAlarm({ id: alarm?.id, label: label.trim(), time, days, snoozeMin, on: true });
    onClose();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.scrim} onPress={onClose} accessibilityLabel="Close alarm" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={[s.sheetBox, { maxHeight: height * 0.85 }]} contentContainerStyle={s.sheet} keyboardShouldPersistTaps="handled">
          <View style={s.row}>
            <Text style={s.h2} accessibilityRole="header">{alarm ? 'Change alarm' : 'New alarm'}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close"><Icon name="x" size={22} /></Pressable>
          </View>
          <TextInput value={label} onChangeText={setLabel} placeholder="What is it for?" placeholderTextColor={color.text2} style={s.input} accessibilityLabel="Alarm name" />
          <TimePicker label="Time" value={time} onChange={setTime} />
          <Text style={s.note}>Repeat on. Pick no days to ring once.</Text>
          <View style={s.days}>
            {DAYS.map(([d, name]) => {
              const on = days.includes(d);
              return (
                <Pressable key={d} onPress={() => setDays(on ? days.filter((x) => x !== d) : [...days, d])} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={name} style={[s.day, on && s.dayOn]}>
                  <Text style={[s.dayText, on && { color: '#fff' }]}>{name}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={s.note}>Snooze waits</Text>
          <Pills label="Snooze" value={snoozeMin} onChange={setSnooze} options={SNOOZE_CHOICES.map((m) => ({ value: m, label: `${m} min` }))} />
          <Button label="Save alarm" onPress={save} />
          {alarm ? <Button kind="soft" icon="trash-2" label="Delete alarm" onPress={async () => { await store.removeAlarm(alarm.id); onClose(); }} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheetBox: { flexGrow: 0, backgroundColor: color.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxWidth: 560, width: '100%', alignSelf: 'center' },
  sheet: { padding: space.xl, gap: space.md, paddingBottom: 32 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  h2: { fontSize: 20, fontWeight: '700', color: color.text },
  input: { fontSize: 17, color: color.text, backgroundColor: color.bg, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, paddingHorizontal: 14, paddingVertical: 14 },
  note: { fontSize: font.small, color: color.text2 },
  days: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, minHeight: 44, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: color.accent },
  dayText: { fontSize: 13, fontWeight: '600', color: color.text },
});
