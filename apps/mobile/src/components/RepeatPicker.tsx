import { REPEAT_CHOICES, type RepeatChoice } from '@reset/core';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { color, radius } from '../theme';

const OPTIONS: Array<{ key: RepeatChoice | null; label: string }> = [{ key: null, label: 'Once' }, ...REPEAT_CHOICES];

export function RepeatPicker({ value, onChange }: { value: RepeatChoice | null; onChange: (v: RepeatChoice | null) => void }) {
  return (
    <View style={s.seg} accessibilityRole="radiogroup" accessibilityLabel="Repeat">
      {OPTIONS.map((o) => (
        <Pressable key={o.label} onPress={() => onChange(o.key)} style={[s.btn, value === o.key && s.on]} accessibilityRole="radio" accessibilityState={{ selected: value === o.key }} accessibilityLabel={`Repeat: ${o.label}`}>
          <Text style={[s.text, value === o.key && { color: '#fff' }]} numberOfLines={1}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: color.muted, borderRadius: radius.md, padding: 3, gap: 3 },
  btn: { flex: 1, minHeight: 40, paddingHorizontal: 4, borderRadius: radius.md - 3, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: color.accent },
  text: { fontSize: 13, fontWeight: '600', color: color.text },
});
