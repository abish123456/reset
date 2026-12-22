import { ScrollView, StyleSheet, Text } from 'react-native';
import { Card, ScreenTitle } from '../components/ui';
import { color, font, space } from '../theme';

/** Honest stand-in for screens that arrive in a later M1 step. */
export function Placeholder({ overline, title, note }: { overline: string; title: string; note: string }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentContainerStyle={s.content}>
      <ScreenTitle overline={overline} title={title} />
      <Card><Text style={s.note}>{note}</Text></Card>
    </ScrollView>
  );
}
const s = StyleSheet.create({
  content: { padding: space.lg, paddingTop: space.xl, gap: space.md, maxWidth: 720, width: '100%', alignSelf: 'center' },
  note: { fontSize: font.body, color: color.text2 },
});
