import { SNOOZE_CHOICES, addDays, type NotificationSettings } from '@reset/core';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Columns, useContentWidth } from '../components/Columns';
import { Button, Card, Icon, Pills, ScreenTitle, type IconName } from '../components/ui';
import { TimeStepper } from '../components/TimeStepper';
import { canScheduleOnDevice, onComputer } from '../data/notify';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';
import { useState } from 'react';

function Row({ icon, title, sub, value, onChange, disabled }: { icon: IconName; title: string; sub?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <View style={[st.row, disabled && { opacity: 0.45 }]}>
      <View style={st.iconBox}><Icon name={icon} size={18} /></View>
      <View style={{ flex: 1 }}>
        <Text style={st.body}>{title}</Text>
        {sub ? <Text style={st.small}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel={title} />
    </View>
  );
}

export function NotificationSettingsScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const width = useContentWidth();
  const s = store.notifSettings;
  const set = (p: Partial<NotificationSettings>) => store.setNotifSettings(p);
  const [testNote, setTestNote] = useState<string | null>(null);
  const tomorrow = addDays(store.today, 1);
  const off = !s.enabled;

  const permLine = !s.enabled
    ? 'Off. You will still see everything in the app.'
    : store.permission === 'unsupported' ? 'Browsers cannot show alerts for a closed app. Reminders appear in the inbox here. Phones get real notifications.'
    : store.permission === 'granted' ? (onComputer ? 'On. They arrive while RE:SET is open or in the tray.' : 'On, this device only.')
    : store.permission === 'denied' ? `Blocked in your ${onComputer ? 'Windows' : 'phone'} settings. Allow RE:SET there to get reminders.`
    : 'Not allowed yet. Tap Allow to let RE:SET send reminders.';

  const test = async () => {
    const r = await store.sendTestNotification();
    setTestNote(r === 'sent' ? 'Sent. It should arrive in a few seconds.' : r === 'inbox' ? 'Added to your inbox. Phones show a real notification.' : 'Could not send. Check that notifications are allowed for RE:SET.');
  };

  return (
    <ScrollView style={st.page} contentContainerStyle={[st.content, width]}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={st.back} hitSlop={8}><Icon name="chevron-left" size={22} /></Pressable>
      <ScreenTitle overline="Reminders and rituals" title="Notification settings" />

      <Columns
        main={<>
      <Card style={{ gap: space.sm }}>
        <View style={st.row}>
          <View style={st.iconBox}><Icon name="bell" size={18} /></View>
          <View style={{ flex: 1 }}>
            <Text style={[st.body, { fontWeight: '600' }]}>Allow notifications</Text>
            <Text style={st.small}>{permLine}</Text>
          </View>
          <Switch value={s.enabled} onValueChange={(v) => set({ enabled: v })} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="Allow notifications" />
        </View>
        {s.enabled && canScheduleOnDevice && store.permission === 'undetermined' ? <Button kind="soft" label={onComputer ? 'Allow on this computer' : 'Allow on this phone'} onPress={store.askPermission} /> : null}
        <Button kind="soft" icon="send" label="Send test reminder" onPress={test} />
        {testNote ? <Text style={st.small} accessibilityLiveRegion="polite">{testNote}</Text> : null}
      </Card>

      <Card style={{ padding: 0, gap: 0, opacity: off ? 0.5 : 1 }}>
        <Text style={st.h3}>What to notify me about</Text>
        <Row icon="bell" title="Task and routine reminders" sub="At the planned time" value={s.reminders} onChange={(v) => set({ reminders: v })} disabled={off} />
        <Row icon="alert-circle" title="Missed items" sub="One quiet summary in your inbox, not a pile of alerts" value={s.missed} onChange={(v) => set({ missed: v })} disabled={off} />
        <Row icon="moon" title="Daily Reset" sub="Evening at 21:00" value={s.dailyReset} onChange={(v) => set({ dailyReset: v })} disabled={off} />
        <Row icon="flag" title="Weekly Reset" sub="Sunday at 18:00" value={s.weeklyReset} onChange={(v) => set({ weeklyReset: v })} disabled={off} />
        <Row icon="shopping-bag" title="Purchase Pause" sub="When a 24-hour cooling-off is over" value={s.purchasePause} onChange={(v) => set({ purchasePause: v })} disabled={off} />
      </Card>

      {Platform.OS === 'android' ? (
        <Card style={{ gap: space.sm }}>
          <Text style={st.h3p}>Make alarms arrive on time</Text>
          <Text style={st.small}>Some phones stop apps in the background to save battery. In your phone's settings, for RE:SET:</Text>
          {['Turn on Autostart', 'Let it use battery in the background', 'Lock it in the recent apps screen'].map((t, i) => (
            <Text key={t} style={st.body}>{i + 1}. {t}</Text>
          ))}
          <Button kind="soft" icon="external-link" label="Open RE:SET's phone settings" onPress={() => { void Linking.openSettings(); }} />
        </Card>
      ) : null}

      <Card style={{ gap: space.sm }}>
        <Text style={st.h3p}>Snooze waits</Text>
        <Pills label="Snooze" value={s.snoozeMin} onChange={(v) => set({ snoozeMin: v })} options={SNOOZE_CHOICES.map((m) => ({ value: m, label: `${m} min` }))} />
        <Text style={st.small}>Used by the Snooze button on a notification. Water and sleep reminders are set on their own screens, opened from Home.</Text>
      </Card>

        </>}
        side={<>
      <Card style={{ gap: space.md, opacity: off || !s.reminders ? 0.5 : 1 }}>
        <View style={st.rowBetween}>
          <Text style={st.h3p}>Reminder ladder</Text>
          <Switch value={s.escalation} onValueChange={(v) => set({ escalation: v })} disabled={off || !s.reminders} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="Reminder ladder" />
        </View>
        <Text style={st.small}>Neutral wording, never guilt. Each activity gets at most {s.escalation ? s.maxPerActivity : 1} notification{(s.escalation ? s.maxPerActivity : 1) > 1 ? 's' : ''}.</Text>
        <View style={{ gap: space.md, opacity: s.escalation ? 1 : 0.45 }}>
          {[['1', 'Reminder', 'At the planned time'], ['2', 'Follow-up', '+10 min · Done, Shrink, Snooze'], ['3', 'Last nudge', '+30 min · Done, Shrink, Skip'], ['·', 'Marked missed', 'Quietly, with a one-tap “why?” for your review']].map(([n, t, d]) => (
            <View key={t} style={st.step}>
              <View style={[st.num, n === '·' && { backgroundColor: color.muted }]}><Text style={[st.numText, n === '·' && { color: color.text2 }]}>{n}</Text></View>
              <View style={{ flex: 1 }}><Text style={[st.body, { fontWeight: '600' }]}>{t}</Text><Text style={st.small}>{d}</Text></View>
            </View>
          ))}
        </View>
        <View style={st.rowBetween}>
          <Text style={st.small}>Max per activity</Text>
          <View style={st.seg} accessibilityRole="radiogroup">
            {([1, 2, 3] as const).map((m) => (
              <Pressable key={m} onPress={() => set({ maxPerActivity: m })} disabled={!s.escalation || off || !s.reminders} accessibilityRole="radio" accessibilityState={{ selected: s.maxPerActivity === m }} style={[st.segBtn, s.maxPerActivity === m && st.segOn]}>
                <Text style={[st.segText, s.maxPerActivity === m && { color: '#fff' }]}>{m}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Card>

      <Card style={{ padding: 0, gap: 0 }}>
        <Text style={st.h3}>Calm</Text>
        <Row icon="moon" title="Quiet hours" sub={`${s.quietFrom} to ${s.quietTo}. Held until morning`} value={s.quietHours} onChange={(v) => set({ quietHours: v })} />
        {s.quietHours ? (
          <View style={st.steppers}>
            <TimeStepper label="From" value={s.quietFrom} onChange={(v) => set({ quietFrom: v })} />
            <TimeStepper label="To" value={s.quietTo} onChange={(v) => set({ quietTo: v })} />
          </View>
        ) : null}
        <Row icon="clock" title="Hold during focus" sub="Reminders wait until your session ends" value={s.holdDuringFocus} onChange={(v) => set({ holdDuringFocus: v })} />
        <Row icon="volume-2" title="Sound and vibration" sub="Off: reminders arrive silently. Alarms still ring" value={s.sound} onChange={(v) => set({ sound: v })} />
      </Card>

      <Card style={{ padding: 0, gap: 0 }}>
        <Text style={st.h3}>Leave days</Text>
        <Row icon="sun" title="Today is a leave day" sub="No reminders, and nothing counts as missed" value={store.leaveDays.includes(store.today)} onChange={(v) => store.setLeaveDay(store.today, v)} />
        <Row icon="sun" title="Tomorrow is a leave day" value={store.leaveDays.includes(tomorrow)} onChange={(v) => store.setLeaveDay(tomorrow, v)} />
      </Card>

      <Card style={st.noteRow}>
        <Icon name="heart" size={18} />
        <Text style={[st.small, { flex: 1 }]}>In Bad Day Mode only essential tasks remind you.</Text>
      </Card>
        </>}
      />
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 56 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  iconBox: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  h3: { fontSize: font.h2, fontWeight: '600', color: color.text, paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: 4 },
  h3p: { fontSize: font.h2, fontWeight: '600', color: color.text },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  numText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  seg: { flexDirection: 'row', backgroundColor: color.muted, borderRadius: radius.md, padding: 3, gap: 3 },
  segBtn: { width: 44, height: 36, borderRadius: radius.md - 3, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: color.accent },
  segText: { fontSize: font.body, fontWeight: '600', color: color.text },
  steppers: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.md },
  pad: { paddingHorizontal: space.lg, paddingVertical: space.sm },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
