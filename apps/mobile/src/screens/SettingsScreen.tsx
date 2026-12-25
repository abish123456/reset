import { accountSummary, GRACE_OPTIONS, syncLine } from '@reset/core';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Columns, useContentWidth } from '../components/Columns';
import { BackButton, Card, Icon, Overline, ScreenTitle } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const PARTS = [['water', 'Water'], ['walking', 'Walking'], ['travel', 'Travel'], ['sleep', 'Sleep'], ['office', 'Office'], ['focus', 'Focus'], ['work', 'Work timer'], ['due', 'Bills & dates'], ['money', 'Money']] as const;

export function SettingsScreen({ onBack, onDetails, onNotifications, onReset, onWeekly, onFresh, onExport, onAccount, onFeedback, onWork }: { onBack: () => void; onDetails: () => void; onNotifications: () => void; onReset: () => void; onWeekly: () => void; onFresh: () => void; onExport: () => void; onAccount: () => void; onFeedback: () => void; onWork: () => void }) {
  const store = useStore();
  const acct = accountSummary(store.account, store.accountConfigured, syncLine(store.syncStatus, new Date()));
  const [lockNote, setLockNote] = useState<string | null>(null);
  const width = useContentWidth();
  const toggleLock = async (on: boolean) => {
    setLockNote(null);
    if (!on) { await store.turnOffLock(); return; }
    const out = await store.turnOnLock();
    if (out.kind !== 'unlocked') setLockNote(out.message);
  };
  const lockHelp = store.lockSupported
    ? "Asks for your fingerprint, face or phone PIN when you open the app."
    : Platform.OS === 'web' ? 'App lock works on phones, not in the browser.' : "Set up a fingerprint, face or PIN in your phone's settings first.";
  const signedIn = store.account.status === 'in';
  const link = (title: string, sub: string, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={s.row}>
      <View style={{ flex: 1 }}>
        <Text style={s.body}>{title}</Text>
        <Text style={s.small}>{sub}</Text>
      </View>
      <Icon name="chevron-right" size={20} tint={color.text2} />
    </Pressable>
  );
  const ritual = (title: string, sub: string, action: string, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={s.row}>
      <View style={{ flex: 1 }}>
        <Text style={s.body}>{title}</Text>
        <Text style={s.small}>{sub}</Text>
      </View>
      <Text style={s.link}>{action}</Text>
    </Pressable>
  );
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentContainerStyle={[s.content, width]}>
      <BackButton onPress={onBack} />
      <ScreenTitle overline="RE:SET" title="Settings" />
      <Card>
        <Pressable onPress={onAccount} accessibilityRole="button" accessibilityLabel={`Account. ${acct.title}`} style={s.row}>
          <View style={s.avatar}><Icon name="user" size={20} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.body} numberOfLines={1}>{acct.title}</Text>
            <Text style={s.small}>{acct.detail}</Text>
          </View>
          {store.accountConfigured ? <Text style={s.link}>{signedIn ? 'Manage' : 'Sign in'}</Text> : null}
        </Pressable>
      </Card>
      <Columns
        main={<>
      <Card style={{ gap: space.sm }}>
        <Overline>Modules</Overline>
        <Text style={s.small}>Switching a part off hides it and keeps what you recorded. Turn its reminders off first if you no longer want them.</Text>
        {PARTS.map(([key, label]) => (
          <View key={key} style={s.row}>
            <Text style={[s.small, { flex: 1 }]}>{label}</Text>
            <Switch value={store.modules[key]} onValueChange={(v) => store.setModules({ [key]: v })} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel={`Show ${label}`} />
          </View>
        ))}
        {store.modules.work || store.modules.office ? link('Open Work', 'Tasks with a clock, projects, time reports, attendance', onWork) : null}
      </Card>
      <Card style={{ gap: space.lg }}>
        <Overline>Routine</Overline>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Bad Day Mode</Text>
            <Text style={s.small}>Essentials only, streaks protected</Text>
          </View>
          <Switch value={store.badDay} onValueChange={store.setBadDay} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="Bad Day Mode" />
        </View>
        {link('Notifications', 'Reminders, quiet hours, leave days', onNotifications)}
        {link('My details', 'Weight, work week, places and goals', onDetails)}
      </Card>
      <Card style={{ gap: space.lg }}>
        <Overline>Rituals</Overline>
        {ritual('Daily Reset', 'Every evening at 21:00', 'Try', onReset)}
        {ritual('Weekly Reset', 'Sunday at 18:00', 'Try', onWeekly)}
        {ritual('Fresh Start', 'Shown after several quiet days', 'Preview', onFresh)}
      </Card>
        </>}
        side={<>
      <Card style={{ gap: space.md }}>
        <Overline>Privacy and data</Overline>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>App lock</Text>
            <Text style={s.small}>{lockHelp}</Text>
          </View>
          <Switch value={store.lock.enabled} onValueChange={toggleLock} disabled={!store.lockSupported && !store.lock.enabled} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="App lock" />
        </View>
        {lockNote ? <Text accessibilityLiveRegion="polite" style={s.small}>{lockNote}</Text> : null}
        {store.lock.enabled ? (
          <View style={{ gap: space.sm }}>
            <Text style={s.small}>Lock again</Text>
            <View style={s.pills} accessibilityRole="radiogroup">
              {GRACE_OPTIONS.map((o) => (
                <Pressable key={o.sec} onPress={() => store.setLockGrace(o.sec)} accessibilityRole="radio" accessibilityState={{ selected: store.lock.graceSec === o.sec }} accessibilityLabel={o.label} style={[s.pill, store.lock.graceSec === o.sec && s.pillOn]}>
                  <Text style={[s.pillText, store.lock.graceSec === o.sec && { color: '#fff' }]}>{o.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Sync</Text>
            <Text style={s.small}>{!signedIn ? 'Local only. Works fully offline' : store.syncPaused ? 'Paused on this device' : syncLine(store.syncStatus, new Date())}</Text>
          </View>
          <Switch
            value={signedIn && !store.syncPaused} disabled={!store.accountConfigured}
            onValueChange={(on) => (signedIn ? void store.setSyncPaused(!on) : onAccount())}
            trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="Sync"
          />
        </View>
        {link('Export my data', 'A backup file (JSON) or spreadsheets (CSV)', onExport)}
      </Card>
      <Card>
        {link('Send feedback', 'Say what to fix, or what you like', onFeedback)}
      </Card>
      <Text style={s.small}>No AI features. Your data stays on this device unless you turn on sync. Version 0.1 · private beta.</Text>
        </>}
      />
    </ScrollView>
  );
}
const s = StyleSheet.create({
  content: { padding: space.lg, paddingTop: space.md, paddingBottom: 40, gap: space.md, maxWidth: 720, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  link: { fontSize: font.small, color: color.text, textDecorationLine: 'underline', fontWeight: '600' },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pill: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: color.muted },
  pillOn: { backgroundColor: color.accent },
  pillText: { fontSize: 14, fontWeight: '600', color: color.text },
});
