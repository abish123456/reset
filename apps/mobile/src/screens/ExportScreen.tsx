import { CSV_KINDS, type CsvKind } from '@reset/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Icon, Overline } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

/** Export my data: one full backup, or a single table as a spreadsheet file. Nothing leaves the device unless you send it. */
export function ExportScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);

  const run = async (kind: 'backup' | CsvKind) => {
    setBusy(kind);
    setNote(null);
    try {
      setNote({ text: await store.exportData(kind), bad: false });
    } catch {
      setNote({ text: 'That did not work, and nothing was changed. Please try again.', bad: true });
    } finally {
      setBusy(null);
    }
  };

  const counts: Record<CsvKind, number> = { tasks: store.tasks.length, expenses: store.expenses.length, focus: store.focusSessions.length, skips: store.skips.length, time: store.workEntries.length };
  const total = store.tasks.length + store.expenses.length + store.focusSessions.length + store.skips.length + store.workEntries.length + store.dues.length + store.thoughts.length + store.pauses.length;

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to Settings" style={s.back} hitSlop={8}><Icon name="chevron-left" size={22} /></Pressable>
      <View style={{ gap: 4 }}>
        <Text style={s.h1} accessibilityRole="header">Export my data</Text>
        <Text style={s.sub}>Your data lives on this device. Keep a copy somewhere safe.</Text>
      </View>

      {note ? (
        <Card style={note.bad ? { backgroundColor: color.warnSoft, borderColor: color.warnSoft } : { backgroundColor: color.okSoft, borderColor: color.okSoft }}>
          <Text accessibilityLiveRegion="polite" style={{ color: note.bad ? color.warn : color.ok, fontWeight: '600' }}>{note.text}</Text>
        </Card>
      ) : null}

      <Card style={{ gap: space.md }}>
        <View style={s.row}>
          <View style={s.iconBox}><Icon name="archive" size={20} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.strong}>Full backup</Text>
            <Text style={s.small}>Everything in one file (.json): tasks, focus, money, day records and your settings. {total} {total === 1 ? 'item' : 'items'} right now.</Text>
          </View>
        </View>
        <Button label={busy === 'backup' ? 'Preparing…' : 'Save full backup'} icon="download" onPress={() => run('backup')} disabled={busy !== null} />
      </Card>

      <View style={{ gap: space.sm }}>
        <Overline>Spreadsheets (.csv)</Overline>
        <Card style={{ padding: 0, gap: 0 }}>
          {CSV_KINDS.map((k, i) => (
            <View key={k.kind} style={[s.csvRow, i > 0 && s.divider]}>
              <View style={{ flex: 1 }}>
                <Text style={s.strong}>{k.label}</Text>
                <Text style={s.small}>{k.hint} · {counts[k.kind]} {counts[k.kind] === 1 ? 'row' : 'rows'}</Text>
              </View>
              <Pressable
                onPress={() => run(k.kind)}
                disabled={busy !== null}
                accessibilityRole="button"
                accessibilityLabel={`Export ${k.label} as CSV`}
                style={[s.pill, busy !== null && { opacity: 0.5 }]}
              >
                <Text style={s.pillText}>{busy === k.kind ? 'Preparing…' : 'Export'}</Text>
              </Pressable>
            </View>
          ))}
        </Card>
        <Text style={s.small}>Opens in Excel, Google Sheets and Numbers.</Text>
      </View>

      <Card>
        <Text style={s.small}>The files are plain text and not encrypted. Anyone who gets a copy can read it, so share them with care.</Text>
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 32, maxWidth: 600, width: '100%', alignSelf: 'center' },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  h1: { fontSize: font.title, fontWeight: '700', color: color.text, letterSpacing: -0.3 },
  sub: { fontSize: font.body, color: color.text2 },
  small: { fontSize: font.small, color: color.text2 },
  strong: { fontSize: font.body, fontWeight: '600', color: color.text },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  iconBox: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  csvRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  divider: { borderTopWidth: 1, borderTopColor: color.border },
  pill: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: color.muted },
  pillText: { fontSize: 14, fontWeight: '600', color: color.text },
});
