import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Card, Icon, ScreenTitle } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, space } from '../theme';

export function SettingsScreen({ onNotifications, onWeekly, onFresh, onExport }: { onNotifications: () => void; onWeekly: () => void; onFresh: () => void; onExport: () => void }) {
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
      <Card style={{ gap: space.lg }}>
        <Pressable onPress={onWeekly} accessibilityRole="button" accessibilityLabel="Weekly Reset" style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Weekly Reset</Text>
            <Text style={s.small}>Your week in short and one change. Sunday at 18:00</Text>
          </View>
          <Icon name="chevron-right" size={20} tint={color.text2} />
        </Pressable>
        <Pressable onPress={onFresh} accessibilityRole="button" accessibilityLabel="Fresh Start" style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Fresh Start</Text>
            <Text style={s.small}>Park open tasks and begin again. Nothing is deleted</Text>
          </View>
          <Icon name="chevron-right" size={20} tint={color.text2} />
        </Pressable>
      </Card>
      <Card>
        <Pressable onPress={onExport} accessibilityRole="button" accessibilityLabel="Export my data" style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Export my data</Text>
            <Text style={s.small}>A backup file or spreadsheets of your tasks and spending</Text>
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
