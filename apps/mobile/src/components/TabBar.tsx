import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color } from '../theme';
import { Icon, type IconName } from './ui';

export type TabKey = 'home' | 'today' | 'insights' | 'settings';

const LEFT: Array<{ key: TabKey; label: string; icon: IconName }> = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'today', label: 'Today', icon: 'check-square' },
];
const RIGHT: Array<{ key: TabKey; label: string; icon: IconName }> = [
  { key: 'insights', label: 'Insights', icon: 'bar-chart-2' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
];

export function TabBar({ active, onChange, onAdd }: { active: TabKey; onChange: (k: TabKey) => void; onAdd: () => void }) {
  const insets = useSafeAreaInsets();
  const tab = (t: (typeof LEFT)[number]) => {
    const on = active === t.key;
    return (
      <Pressable key={t.key} onPress={() => onChange(t.key)} style={s.tab} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label}>
        <Icon name={t.icon} size={22} tint={on ? color.text : color.text2} />
        <Text style={[s.label, on && s.labelOn]}>{t.label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {LEFT.map(tab)}
      <View style={s.tab}>
        <Pressable onPress={onAdd} style={s.plus} accessibilityRole="button" accessibilityLabel="Quick add">
          <Icon name="plus" size={26} tint="#fff" />
        </Pressable>
      </View>
      {RIGHT.map(tab)}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: color.surface, borderTopWidth: 1, borderTopColor: color.border, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 2, minHeight: 48, justifyContent: 'center' },
  label: { fontSize: 11, color: color.text2 },
  labelOn: { color: color.text, fontWeight: '600' },
  plus: { width: 52, height: 52, borderRadius: 26, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center', marginTop: -22, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
});
