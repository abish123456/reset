import { SHRINK_MIN, SNOOZE_CHOICES, addDays, alarmDaysLabel, clockLabel, confirmLabel, dayLabel, groupInbox, isOver, localDay, moduleLabel, type Alarm, type InboxItem, type NotifKind, type PlannedNotification } from '@reset/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { AlarmSheet } from '../components/AlarmSheet';
import { BackButton, Button, Card, Icon, Overline, Pills, ScreenTitle, type IconName } from '../components/ui';
import { canFillScreen, canRing, openFullScreenSettings } from '../data/notify';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const ICON: Record<NotifKind, IconName> = {
  reminder: 'bell', 'follow-up': 'bell', 'last-nudge': 'bell', ritual: 'moon', missed: 'alert-circle', test: 'bell', pause: 'shopping-bag', weekly: 'flag', water: 'droplet',
  bedtime: 'moon', wake: 'sun', alarm: 'clock', 'office-in': 'briefcase', 'office-out': 'briefcase', leave: 'navigation', work: 'clock', due: 'calendar',
};

export type AlertsTab = 'inbox' | 'coming' | 'alarms';

export function NotificationsScreen({ tab, onTab, onBack, onSettings, onOpen, onSkip, onShrink }: {
  tab: AlertsTab; onTab: (t: AlertsTab) => void; onBack: () => void; onSettings: () => void; onOpen: (item: InboxItem) => void; onSkip: (item: PlannedNotification) => void; onShrink: () => void;
}) {
  const store = useStore();
  return (
    <>
      <ScrollView style={st.page} contentContainerStyle={st.content}>
        <BackButton onPress={onBack} />
        <ScreenTitle
          overline="Alarms and reminders"
          title="Alerts"
          right={<Pressable onPress={onSettings} accessibilityRole="button" accessibilityLabel="Notification settings" style={st.gear}><Icon name="settings" size={18} /></Pressable>}
        />
        <Pills label="Show" value={tab} onChange={onTab} options={[{ value: 'inbox', label: store.unread ? `Inbox · ${store.unread}` : 'Inbox' }, { value: 'coming', label: 'Coming up' }, { value: 'alarms', label: 'My alarms' }]} />
        {tab === 'inbox' ? <Inbox onOpen={onOpen} /> : tab === 'coming' ? <ComingUp onSkip={onSkip} onShrink={onShrink} /> : <MyAlarms />}
      </ScrollView>
    </>
  );
}

function Inbox({ onOpen }: { onOpen: (item: InboxItem) => void }) {
  const store = useStore();
  const groups = groupInbox(store.inbox, store.today);
  return (
    <>
      {store.unread > 0 ? <Pressable onPress={store.markAllNotifsRead} accessibilityRole="button" accessibilityLabel="Mark all read"><Text style={st.link}>Mark all read</Text></Pressable> : null}
      {groups.length === 0 ? <Card><Text style={st.body}>You are all caught up. Reminders you get will be listed here.</Text></Card> : null}
      {groups.map((g) => (
        <View key={g.label} style={{ gap: space.sm }}>
          <Overline>{g.label}</Overline>
          <Card style={st.list}>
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
    </>
  );
}

/** Every alarm and reminder still to come today and tomorrow, with the three answers. */
function ComingUp({ onSkip, onShrink }: { onSkip: (item: PlannedNotification) => void; onShrink: () => void }) {
  const store = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const tomorrow = addDays(store.today, 1);
  const soon = store.upcoming.filter((p) => localDay(new Date(p.at)) <= tomorrow);
  const s = store.notifSettings;

  if (!s.enabled) return <Card><Text style={st.body}>Notifications are off, so nothing is planned. Turn them on with the gear above.</Text></Card>;
  return (
    <>
      {store.permission === 'denied' ? <Card tone="warn"><Text style={st.small}>This phone is blocking notifications from RE:SET. These will show here but will not alert you.</Text></Card> : null}
      {soon.length === 0 ? <Card><Text style={st.body}>Nothing is due today or tomorrow.</Text></Card> : null}
      {[store.today, tomorrow].map((day) => {
        const items = soon.filter((p) => localDay(new Date(p.at)) === day);
        if (!items.length) return null;
        return (
          <View key={day} style={{ gap: space.sm }}>
            <Overline>{dayLabel(day, store.today)}</Overline>
            <Card style={st.list}>
              {items.map((p, i) => {
                const confirm = confirmLabel(p.kind);
                const expanded = open === p.key;
                return (
                  <View key={p.key} style={[i > 0 && st.rowBorder]}>
                    <Pressable
                      onPress={() => setOpen(expanded ? null : p.key)} disabled={!confirm} accessibilityRole="button"
                      accessibilityLabel={`${clockLabel(p.at)} ${p.title}, ${moduleLabel(p.kind)}`} style={st.row}
                    >
                      <View style={st.iconBox}><Icon name={ICON[p.kind]} size={18} /></View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={st.body}>{p.title}</Text>
                        <Text style={st.small}>{moduleLabel(p.kind)}{p.key.startsWith('snooze:') ? ' · snoozed' : ''}</Text>
                      </View>
                      <Text style={st.body}>{clockLabel(p.at)}</Text>
                    </Pressable>
                    {expanded && confirm ? (
                      <View style={st.answers}>
                        <Button label={confirm} onPress={() => { setOpen(null); void store.answer(p, 'confirm'); }} />
                        {p.taskId ? <Button kind="soft" icon="play" label={`Shrink to ${SHRINK_MIN} min`} onPress={() => { setOpen(null); void store.answer(p, 'shrink'); onShrink(); }} /> : null}
                        <Text style={st.small}>Snooze for</Text>
                        <Pills label="Snooze for" value={null} onChange={(m: number) => { setOpen(null); void store.answer(p, 'snooze', m); }} options={SNOOZE_CHOICES.map((m) => ({ value: m as number, label: `${m} min` }))} />
                        <Button kind="soft" label="Skip" onPress={() => { setOpen(null); onSkip(p); }} />
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </Card>
          </View>
        );
      })}
      {s.quietHours ? (
        <Card style={st.noteRow}>
          <Icon name="moon" size={18} />
          <Text style={[st.small, { flex: 1 }]}>Quiet hours ({s.quietFrom} to {s.quietTo}) hold reminders. Alarms and sleep times you set still arrive.</Text>
        </Card>
      ) : null}
    </>
  );
}

function MyAlarms() {
  const store = useStore();
  const [sheet, setSheet] = useState<{ alarm: Alarm | null } | null>(null);
  const now = new Date();
  return (
    <>
      {store.alarms.length === 0 ? <Card><Text style={st.body}>No alarms yet. Add one for medicine, leaving home or anything else.</Text></Card> : (
        <Card style={st.list}>
          {store.alarms.map((a, i) => {
            const on = a.on && !isOver(a, now);
            return (
              <View key={a.id} style={[st.row, i > 0 && st.rowBorder, { alignItems: 'center' }]}>
                <Pressable onPress={() => setSheet({ alarm: a })} accessibilityRole="button" accessibilityLabel={`Change ${a.label || 'alarm'} at ${a.time}`} style={{ flex: 1 }}>
                  <Text style={[st.time, !on && { color: color.text2 }]}>{a.time}</Text>
                  <Text style={st.small}>{a.label || 'Alarm'} · {alarmDaysLabel(a, now)}</Text>
                </Pressable>
                <Switch value={on} onValueChange={(v) => store.saveAlarm({ ...a, on: v })} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel={`${a.label || 'Alarm'} ${a.time} on`} />
              </View>
            );
          })}
        </Card>
      )}
      <Button icon="plus" label="New alarm" onPress={() => setSheet({ alarm: null })} />
      {!store.notifSettings.enabled ? <Text style={st.small}>Notifications are off, so alarms will not sound.</Text> : null}
      {canFillScreen() ? null : (
        <Card tone="warn">
          <Text style={st.small}>This phone will not let an alarm fill the screen. It still rings, with its buttons on the notification.</Text>
          <Button kind="soft" label="Allow full-screen alarms" onPress={openFullScreenSettings} />
        </Card>
      )}
      <Text style={st.small}>
        {canRing
          ? 'Alarms ring and vibrate until you press Done, Snooze or Skip, for up to 5 minutes. Open RE:SET at least once a week so they stay scheduled.'
          : 'These are notifications with sound and vibration, not an alarm that keeps ringing. For waking up, also use your clock app. Open RE:SET at least once a week so they stay scheduled.'}
      </Text>
      {sheet ? <AlarmSheet alarm={sheet.alarm} onClose={() => setSheet(null)} /> : null}
    </>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  gear: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  link: { fontSize: font.small, color: color.text, textDecorationLine: 'underline', fontWeight: '500' },
  list: { padding: 0, gap: 0 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, padding: space.lg },
  rowBorder: { borderTopWidth: 1, borderTopColor: color.border },
  iconBox: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  time: { fontSize: 24, fontWeight: '700', color: color.text, fontVariant: ['tabular-nums'] },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.accent },
  answers: { gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.lg },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
