import { clockLabel, groupInbox, type InboxItem } from '@reset/core';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, Icon, Overline, ScreenTitle, type IconName } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const ICON: Record<InboxItem['kind'], IconName> = {
  reminder: 'bell', 'follow-up': 'bell', 'last-nudge': 'bell', ritual: 'moon', missed: 'alert-circle', test: 'bell', pause: 'shopping-bag', weekly: 'flag',
};

export function NotificationsScreen({ onBack, onSettings, onOpen }: { onBack: () => void; onSettings: () => void; onOpen: (item: InboxItem) => void }) {
  const store = useStore();
  const groups = groupInbox(store.inbox, store.today);
  const s = store.notifSettings;

  return (
    <ScrollView style={st.page} contentContainerStyle={st.content}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={st.back} hitSlop={8}><Icon name="chevron-left" size={22} /></Pressable>
      <ScreenTitle
        overline={`${store.unread} unread`}
        title="Notifications"
        right={
          <View style={st.headActions}>
            {store.unread > 0 ? <Pressable onPress={store.markAllNotifsRead} accessibilityRole="button" accessibilityLabel="Mark all read"><Text style={st.link}>Mark all read</Text></Pressable> : null}
            <Pressable onPress={onSettings} accessibilityRole="button" accessibilityLabel="Notification settings" style={st.gear}><Icon name="settings" size={18} /></Pressable>
          </View>
        }
      />

      {groups.length === 0 ? <Card><Text style={st.body}>You are all caught up. Reminders you get will be listed here.</Text></Card> : null}

      {groups.map((g) => (
        <View key={g.label} style={{ gap: space.sm }}>
          <Overline>{g.label}</Overline>
          <Card style={{ padding: 0, gap: 0 }}>
            {g.items.map((n, i) => (
              <Pressable
                key={n.id} onPress={() => onOpen(n)} accessibilityRole="button"
                accessibilityLabel={`${n.unread ? 'Unread. ' : ''}${n.title}. ${n.body}. ${clockLabel(n.at)}`}
                style={[st.row, i > 0 && st.rowBorder]}
              >
                <View style={[st.iconBox, n.kind === 'missed' && { backgroundColor: color.warnSoft }]}>
                  <Icon name={ICON[n.kind]} size={18} tint={n.kind === 'missed' ? '#7A5410' : color.text} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[st.body, n.unread && { fontWeight: '600' }]}>{n.title}</Text>
                  <Text style={st.small}>{n.body}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Text style={st.small}>{clockLabel(n.at)}</Text>
                  {n.unread ? <View style={st.dot} /> : null}
                </View>
              </Pressable>
            ))}
          </Card>
        </View>
      ))}

      {s.quietHours ? (
        <Card style={st.noteRow}>
          <Icon name="moon" size={18} />
          <Text style={[st.small, { flex: 1 }]}>Quiet hours are on ({s.quietFrom} to {s.quietTo}). Reminders wait until morning.</Text>
        </Card>
      ) : null}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 32, maxWidth: 720, width: '100%', alignSelf: 'center' },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  headActions: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: 6 },
  gear: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  link: { fontSize: font.small, color: color.text, textDecorationLine: 'underline', fontWeight: '500' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, padding: space.lg },
  rowBorder: { borderTopWidth: 1, borderTopColor: color.border },
  iconBox: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.accent },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
