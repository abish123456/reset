import { SKIP_REASONS, type SkipReason } from '@reset/core';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';
import { Button, Icon, Overline } from './ui';

/** "What got in the way?" One tap, then either the smallest version counts or the task moves to tomorrow. */
export function SkipSheet({ taskId, onClose }: { taskId: string | null; onClose: () => void }) {
  const store = useStore();
  const [reason, setReason] = useState<SkipReason | null>(null);
  const task = taskId ? store.tasks.find((t) => t.id === taskId) : undefined;

  const close = () => { setReason(null); onClose(); };
  const go = async (choice: 'minimum' | 'tomorrow') => {
    if (!task) return;
    await store.skipTask(task.id, reason ?? 'Other', choice);
    close();
  };

  return (
    <Modal visible={!!task} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={s.scrim} onPress={close} accessibilityLabel="Close" />
      <View style={s.sheet}>
        <View style={s.rowBetween}>
          <View style={{ flex: 1, gap: 4 }}>
            <Overline>{task?.title ?? ''}</Overline>
            <Text style={s.h1} accessibilityRole="header">What got in the way?</Text>
          </View>
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close"><Icon name="x" size={22} /></Pressable>
        </View>
        <Text style={s.small}>One tap. Your weekly review uses this to find what to change.</Text>

        <View style={s.pills}>
          {SKIP_REASONS.map((r) => (
            <Pressable key={r} onPress={() => setReason(r)} accessibilityRole="radio" accessibilityState={{ selected: reason === r }} style={[s.pill, reason === r && s.pillOn]}>
              <Text style={[s.pillText, reason === r && { color: '#fff' }]}>{r}</Text>
            </Pressable>
          ))}
        </View>

        <View style={s.tip}>
          <Icon name="clock" size={20} tint={color.ok} />
          <View style={{ flex: 1 }}>
            <Text style={s.tipTitle}>Try the smallest version</Text>
            <Text style={s.tipSub}>{task?.minimumVersion ?? 'A few minutes still counts and keeps your routine alive.'}</Text>
          </View>
        </View>

        <Button label="Do the smallest version" onPress={() => go('minimum')} />
        <Button kind="soft" label="Skip today, move to tomorrow" onPress={() => go('tomorrow')} />
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: color.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, gap: space.md, paddingBottom: 32, maxWidth: 560, width: '100%', alignSelf: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  h1: { fontSize: 24, fontWeight: '700', color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill, borderWidth: 1, borderColor: color.border, backgroundColor: color.surface },
  pillOn: { backgroundColor: color.accent, borderColor: color.accent },
  pillText: { fontSize: font.body, color: color.text, fontWeight: '500' },
  tip: { flexDirection: 'row', gap: space.md, backgroundColor: color.okSoft, borderRadius: radius.lg, padding: space.md, alignItems: 'center' },
  tipTitle: { fontWeight: '600', color: color.ok },
  tipSub: { fontSize: font.small, color: color.ok },
});
