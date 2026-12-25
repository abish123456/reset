import { accountSummary, GRACE_OPTIONS, syncLine } from '@reset/core';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Columns, useContentWidth } from '../components/Columns';
import { BackButton, Card, Icon, ScreenTitle } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const PARTS = [['water', 'Water'], ['walking', 'Walking'], ['travel', 'Travel'], ['sleep', 'Sleep'], ['office', 'Office'], ['focus', 'Focus'], ['work', 'Work timer'], ['due', 'Bills & dates'], ['money', 'Money']] as const;

export function SettingsScreen({ onBack, onDetails, onNotifications, onReset, onWeekly, onFresh, onExport, onAccount, onFeedback }: { onBack: () => void; onDetails: () => void; onNotifications: () => void; onReset: () => void; onWeekly: () => void; onFresh: () => void; onExport: () => void; onAccount: () => void; onFeedback: () => void }) {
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
          <Icon name="chevron-right" size={20} tint={color.text2} />
        </Pressable>
      </Card>
      <Card>
        <Pressable onPress={onFeedback} accessibilityRole="button" accessibilityLabel="Send feedback" style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Send feedback</Text>
            <Text style={s.small}>Say what to fix, or what you like</Text>
          </View>
          <Icon name="chevron-right" size={20} tint={color.text2} />
        </Pressable>
      </Card>
      <Columns
        main={<>
      <Card>
        <Pressable onPress={onDetails} accessibilityRole="button" accessibilityLabel="My details" style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>My details</Text>
            <Text style={s.small}>Weight, work week, places and goals</Text>
          </View>
          <Icon name="chevron-right" size={20} tint={color.text2} />
        </Pressable>
      </Card>
      <Card style={{ gap: space.sm }}>
        <Text style={s.body}>What you use</Text>
        <Text style={s.small}>Switching a part off hides it and keeps what you recorded. Turn its reminders off first if you no longer want them.</Text>
        {PARTS.map(([key, label]) => (
          <View key={key} style={s.row}>
            <Text style={[s.small, { flex: 1 }]}>{label}</Text>
            <Switch value={store.modules[key]} onValueChange={(v) => store.setModules({ [key]: v })} trackColor={{ true: color.accent }} accessibilityLabel={`Show ${label}`} />
          </View>
        ))}
      </Card>
      <Card>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Bad Day Mode</Text>
            <Text style={s.small}>Essentials only. Nothing is lost</Text>
          </View>
          <Switch value={store.badDay} onValueChange={store.setBadDay} trackColor={{ true: color.accent }} accessibilityLabel="Bad Day Mode" />
        </View>
      </Card>
        </>}
        side={<>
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
        <Pressable onPress={onReset} accessibilityRole="button" accessibilityLabel="Daily Reset" style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Daily Reset</Text>
            <Text style={s.small}>Close the day and set up tomorrow. Every evening at 21:00</Text>
          </View>
          <Icon name="chevron-right" size={20} tint={color.text2} />
        </Pressable>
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
      <Card style={{ gap: space.md }}>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>App lock</Text>
            <Text style={s.small}>{lockHelp}</Text>
          </View>
          <Switch value={store.lock.enabled} onValueChange={toggleLock} disabled={!store.lockSupported && !store.lock.enabled} trackColor={{ true: color.accent }} accessibilityLabel="App lock" />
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
        <Text style={s.small}>No AI, and an account is optional. Version 0.1 · private beta.</Text>
      </Card>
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
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pill: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: color.muted },
  pillOn: { backgroundColor: color.accent },
  pillText: { fontSize: 14, fontWeight: '600', color: color.text },
});
