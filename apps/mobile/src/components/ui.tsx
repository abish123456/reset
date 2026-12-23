import { Feather } from '@expo/vector-icons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { color, font, radius, space } from '../theme';

export type IconName = ComponentProps<typeof Feather>['name'];

export function Icon({ name, size = 20, tint = color.text }: { name: IconName; size?: number; tint?: string }) {
  return <Feather name={name} size={size} color={tint} />;
}

export function Card({ children, style, tone }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'warn' }) {
  return <View style={[s.card, tone === 'warn' && s.cardWarn, style]}>{children}</View>;
}

export function Overline({ children, light }: { children: ReactNode; light?: boolean }) {
  return <Text style={[s.overline, light && { color: 'rgba(255,255,255,0.65)' }]}>{String(children).toUpperCase()}</Text>;
}

export function Button({
  label, onPress, kind = 'primary', disabled, icon,
}: { label: string; onPress: () => void; kind?: 'primary' | 'soft' | 'onDark' | 'ghostOnDark'; disabled?: boolean; icon?: IconName }) {
  const dark = kind === 'primary';
  const tint = kind === 'primary' ? '#fff' : kind === 'onDark' ? color.accent : kind === 'ghostOnDark' ? '#fff' : color.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        s.btn,
        dark && { backgroundColor: color.accent },
        kind === 'soft' && { backgroundColor: color.muted },
        kind === 'onDark' && { backgroundColor: '#fff' },
        kind === 'ghostOnDark' && { backgroundColor: 'rgba(255,255,255,0.16)' },
        disabled && { opacity: 0.45 },
        pressed && { opacity: 0.8 },
      ]}
    >
      {icon ? <Icon name={icon} size={16} tint={tint} /> : null}
      <Text style={[s.btnText, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, tone }: { label: string; tone?: 'ok' | 'warn' | 'bad' }) {
  const bg = tone === 'ok' ? color.okSoft : tone === 'warn' ? color.warnSoft : tone === 'bad' ? color.badSoft : color.muted;
  const fg = tone === 'ok' ? color.ok : tone === 'warn' ? '#7A5410' : tone === 'bad' ? color.bad : color.text2;
  return (
    <View style={[s.chip, { backgroundColor: bg }]}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: '500' }}>{label}</Text>
    </View>
  );
}

export function ScreenTitle({ overline, title, right }: { overline?: string; title: string; right?: ReactNode }) {
  return (
    <View style={s.titleRow}>
      <View style={{ flex: 1 }}>
        {overline ? <Overline>{overline}</Overline> : null}
        <Text style={s.title} accessibilityRole="header">{title}</Text>
      </View>
      {right}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: color.surface, borderRadius: radius.lg, padding: space.lg, gap: space.md, borderWidth: 1, borderColor: color.border },
  cardWarn: { backgroundColor: color.warnSoft, borderColor: color.warnSoft },
  overline: { fontSize: 11, letterSpacing: 0.8, color: color.text2, fontWeight: '600' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, paddingHorizontal: 18, borderRadius: radius.md },
  btnText: { fontSize: 15, fontWeight: '600' },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  title: { fontSize: font.title, fontWeight: '700', color: color.text, letterSpacing: -0.3 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pill: { minHeight: 40, minWidth: 48, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: color.muted },
  pillOn: { backgroundColor: color.accent },
  pillText: { fontSize: 14, fontWeight: '600', color: color.text },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  fieldLabel: { fontSize: font.small, color: color.text2 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  field: { flex: 1, fontSize: font.body, color: color.text, backgroundColor: color.muted, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44 },
});

/** A row of choices where one is picked. */
export function Pills<T extends string | number>({ options, value, onChange, label }: { options: Array<{ value: T; label: string }>; value: T | null; onChange: (v: T) => void; label: string }) {
  return (
    <View style={s.pills} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => (
        <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="radio" accessibilityState={{ selected: value === o.value }} accessibilityLabel={`${label}: ${o.label}`} style={[s.pill, value === o.value && s.pillOn]}>
          <Text style={[s.pillText, value === o.value && { color: '#fff' }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Back" style={s.back} hitSlop={8}><Icon name="chevron-left" size={22} /></Pressable>
  );
}

/** A number typed by hand (whole unless decimal), saved when it is sensible. Empty clears it. */
export function NumberField({ label, value, unit, min, max, onSave, decimal }: { label: string; value: number | null; unit: string; min: number; max: number; onSave: (n: number | null) => void; decimal?: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (value === null ? '' : String(value));
  const n = Number(shown);
  const bad = shown.trim() !== '' && !(n >= min && n <= max);
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.fieldLabel}>{label}</Text>
      <View style={s.fieldRow}>
        <TextInput
          value={shown} keyboardType={decimal ? 'decimal-pad' : 'number-pad'} accessibilityLabel={label} style={s.field} placeholder="Not set" placeholderTextColor={color.text2}
          onChangeText={(v) => {
            const clean = v.replace(decimal ? /[^0-9.]/g : /[^0-9]/g, '');
            setText(clean);
            const num = Number(clean);
            if (!clean) onSave(null);
            else if (num >= min && num <= max) onSave(num);
          }}
          onBlur={() => setText(null)}
        />
        <Text style={s.fieldLabel}>{unit}</Text>
      </View>
      {bad ? <Text style={s.fieldLabel}>Between {min} and {max}.</Text> : null}
    </View>
  );
}
