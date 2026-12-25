import { unreadCount } from '@reset/core';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';
import { Button, Icon, type IconName } from './ui';

/** From this width the app is on a computer or a large tablet: the menu sits at the side. */
export const WIDE_FROM = 900;

export type Place = 'home' | 'today' | 'health' | 'insights' | 'tasks' | 'focus' | 'money' | 'work' | 'due' | 'office' | 'travel' | 'alerts' | 'settings';

export function Sidebar({ active, onGo, onAdd }: { active: Place | null; onGo: (p: Place) => void; onAdd: () => void }) {
  const store = useStore();
  const { modules } = store;
  const unread = unreadCount(store.inbox);
  const item = (place: Place, label: string, icon: IconName) => {
    const on = active === place;
    return (
      <Pressable key={place} onPress={() => onGo(place)} style={[s.item, on && s.on]} accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on} accessibilityLabel={`Menu: ${label}`}>
        <Icon name={icon} size={18} tint={on ? color.text : color.text2} />
        <Text style={[s.label, on && s.labelOn]}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={s.side} accessibilityRole="tablist">
      <Text style={s.brand}>RE:SET</Text>
      <Button label="Quick add" icon="plus" onPress={onAdd} />
      <ScrollView contentContainerStyle={{ gap: 2 }}>
        {item('home', 'Home', 'home')}
        {item('today', 'Day', 'calendar')}
        {item('tasks', 'Tasks', 'check-square')}
        {item('health', 'Health', 'heart')}
        {item('insights', 'Insights', 'bar-chart-2')}
        <View style={s.gap} />
        {modules.focus ? item('focus', 'Focus', 'target') : null}
        {modules.work ? item('work', 'Work timer', 'clock') : null}
        {modules.money ? item('money', 'Money', 'credit-card') : null}
        {modules.due ? item('due', 'Bills & dates', 'file-text') : null}
        {modules.office ? item('office', 'Office', 'briefcase') : null}
        {modules.travel ? item('travel', 'Travel', 'navigation') : null}
        <View style={s.gap} />
        {item('alerts', unread ? `Notifications (${unread})` : 'Notifications', 'bell')}
        {item('settings', 'Settings', 'settings')}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  side: { width: 232, backgroundColor: color.surface, borderRightWidth: 1, borderRightColor: color.border, padding: space.md, gap: space.md },
  brand: { fontSize: font.h2, fontWeight: '700', color: color.text, paddingHorizontal: space.sm, paddingTop: space.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 40, paddingHorizontal: space.sm, borderRadius: radius.md },
  on: { backgroundColor: color.muted },
  label: { fontSize: font.body, color: color.text2 },
  labelOn: { color: color.text, fontWeight: '600' },
  gap: { height: space.md },
});
