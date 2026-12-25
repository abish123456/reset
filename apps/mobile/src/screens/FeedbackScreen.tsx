import { feedbackReport, type HomeModules } from '@reset/core';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import app from '../../app.json';
import { useContentWidth } from '../components/Columns';
import { BackButton, Button, Card, Overline, ScreenTitle } from '../components/ui';
import { shareText } from '../data/share';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

/** Which phone this is, to make a problem easier to find. Nothing that identifies the person. */
function deviceName(): string {
  if (Platform.OS !== 'android') return 'Computer or browser';
  const c = Platform.constants;
  return `Android ${c.Release} · ${c.Brand} ${c.Model}`;
}

/** The parts this person has switched on, so the ones never opened can be named. */
const partsFor = (m: HomeModules): string[] => [
  'home', 'today', 'health', 'insights', 'tasks', 'alerts', 'settings',
  ...([['focus', m.focus], ['money', m.money], ['water', m.water], ['sleep', m.sleep], ['walk', m.walking], ['travel', m.travel], ['work', m.work || m.office], ['due', m.due]] as const)
    .filter(([, on]) => on).map(([part]) => part),
];

/** What was used and said lately, shown in full before the person sends it to whoever gave them the app. */
export function FeedbackScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const width = useContentWidth();
  const [message, setMessage] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const report = feedbackReport(store.feedback, store.today, {
    app: app.expo.version, device: deviceName(), parts: partsFor(store.modules), message,
  });

  const send = async () => {
    setNote(null);
    const out = await shareText(report);
    if (out === 'cancelled') return;
    if (out === 'failed') { setNote('Could not open sharing. Press and hold the text below to copy it.'); return; }
    setNote(out === 'copied' ? 'Copied. Paste it into WhatsApp or an email.' : 'Thank you.');
    await store.remindFeedback(7);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentContainerStyle={[s.content, width]} keyboardShouldPersistTaps="handled">
      <BackButton onPress={onBack} />
      <ScreenTitle overline="Help make it better" title="Send feedback" />
      <Card style={{ gap: space.sm }}>
        <Text style={s.body}>Anything you want to say?</Text>
        <TextInput
          value={message} onChangeText={(v) => { setMessage(v); setNote(null); }} placeholder="What is annoying, missing or good"
          placeholderTextColor={color.text2} style={s.input} multiline maxLength={2000} accessibilityLabel="Your message"
        />
        <Button label="Send" onPress={send} />
        {note ? <Text style={s.body} accessibilityLiveRegion="polite">{note}</Text> : null}
        <Text style={s.small}>Nothing is sent until you tap Send. Task names, amounts and other entries are never added, only what you type yourself.</Text>
      </Card>
      <Card style={{ gap: space.sm }}>
        <Overline>What will be sent</Overline>
        <Text style={s.report} selectable>{report}</Text>
      </Card>
      <Card>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Ask for feedback</Text>
            <Text style={s.small}>A box after each thing you do, with Skip.</Text>
          </View>
          <Switch value={store.feedback.ask} onValueChange={(on) => void store.setAskQuestions(on)} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="Ask for feedback" />
        </View>
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: space.lg, paddingTop: space.md, paddingBottom: 40, gap: space.md, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  report: { fontSize: font.small, color: color.text, lineHeight: 20 },
  input: { fontSize: font.body, color: color.text, backgroundColor: color.surface, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, paddingHorizontal: 14, paddingVertical: 12, minHeight: 96, textAlignVertical: 'top' },
});
