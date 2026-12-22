import { Pressable, StyleSheet, Text, View } from 'react-native';
import { color, font, radius } from '../theme';
import { Icon } from './ui';

const shift = (hhmm: string, delta: number) => {
  const [h, m] = hhmm.split(':').map(Number);
  const total = (((h ?? 0) * 60 + (m ?? 0) + delta) % 1440 + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

/** A time changed in half-hour steps. */
export function TimeStepper({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={s.stepper} accessibilityLabel={`${label} ${value}`}>
      <Text style={s.small}>{label}</Text>
      <View style={s.row}>
        <Pressable onPress={() => onChange(shift(value, -30))} accessibilityRole="button" accessibilityLabel={`${label} 30 minutes earlier`} style={s.btn}><Icon name="minus" size={16} /></Pressable>
        <Text style={s.time}>{value}</Text>
        <Pressable onPress={() => onChange(shift(value, 30))} accessibilityRole="button" accessibilityLabel={`${label} 30 minutes later`} style={s.btn}><Icon name="plus" size={16} /></Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  stepper: { flex: 1, gap: 6 },
  small: { fontSize: font.small, color: color.text2 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: color.muted, borderRadius: radius.md, padding: 4 },
  btn: { width: 40, height: 40, borderRadius: radius.md - 4, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center' },
  time: { fontSize: 18, fontWeight: '700', color: color.text, fontVariant: ['tabular-nums'] },
});

/** Any time of day: hours and five-minute steps. */
export function TimePicker({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [hh, mm] = value.split(':');
  const part = (name: string, text: string, step: number) => (
    <View style={[s.row, { flex: 1 }]}>
      <Pressable onPress={() => onChange(shift(value, -step))} accessibilityRole="button" accessibilityLabel={`${label} ${name} down`} style={s.btn}><Icon name="minus" size={16} /></Pressable>
      <Text style={s.time}>{text}</Text>
      <Pressable onPress={() => onChange(shift(value, step))} accessibilityRole="button" accessibilityLabel={`${label} ${name} up`} style={s.btn}><Icon name="plus" size={16} /></Pressable>
    </View>
  );
  return (
    <View style={{ gap: 6 }} accessibilityLabel={`${label} ${value}`}>
      <Text style={s.small}>{`${label} · ${value}`}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {part('hour', hh!, 60)}
        {part('minutes', mm!, 5)}
      </View>
    </View>
  );
}
