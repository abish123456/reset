import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Card, Icon, ScreenTitle } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, space } from '../theme';

export function SettingsScreen({ onNotifications }: { onNotifications: () => void }) {
  const store = useStore();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentContainerStyle={s.content}>
      <ScreenTitle overline="RE:SET" title="Settings" />
      <Card>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Bad Day Mode</Text>
            <Text style={s.small}>Essentials only, streaks protected</Text>
          </View>
          <Switch value={store.badDay} onValueChange={store.setBadDay} trackColor={{ true: color.accent }} accessibilityLabel="Bad Day Mode" />
        </View>
      </Card>
      <Card>
        <Pressable onPress={onNotifications} accessibilityRole="button" accessibilityLabel="Notifications" style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Notifications</Text>
            <Text style={s.small}>Reminders, quiet hours, leave days</Text>
          </View>
          <Icon name="chevron-right" size={20} tint={color.text2} />
        </Pressable>
      </Card>
      <Card>
        <Text style={s.body}>Your data stays on this device.</Text>
        <Text style={s.small}>No account and no AI. Sync is optional and arrives later. Version 0.1 · private beta.</Text>
      </Card>
    </ScrollView>
  );
}
const s = StyleSheet.create({
  content: { padding: space.lg, paddingTop: space.xl, gap: space.md, maxWidth: 720, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
});
