import { DEFAULT_FOCUS_MIN, FOCUS_GOAL_MIN, FOCUS_PRESETS, focusLabel, recentSessions, whenLabel } from '@reset/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Columns, useContentWidth } from '../components/Columns';
import { Button, Card, Icon, Overline, ScreenTitle } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

/** Focus hub: start small, see what you have done, and read the thoughts you parked. */
export function FocusScreen({ onBack, notice }: { onBack: () => void; notice: string | null }) {
  const store = useStore();
  const width = useContentWidth();
  const [mins, setMins] = useState<number>(DEFAULT_FOCUS_MIN);
  const task = store.whatNow;
  const title = task?.title ?? 'A focused block';
  const recent = recentSessions(store.focusSessions, 6);

  return (
    <ScrollView style={s.page} contentContainerStyle={[s.content, width]}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to Home" style={s.back} hitSlop={8}>
        <Icon name="chevron-left" size={22} />
      </Pressable>
      <ScreenTitle overline={`${focusLabel(store.focusToday)} today · goal ${focusLabel(FOCUS_GOAL_MIN)}`} title="Focus" />

      {notice ? (
        <Card style={{ backgroundColor: color.okSoft, borderColor: color.okSoft }}>
          <Text style={{ color: color.ok, fontWeight: '600' }}>{notice}</Text>
        </Card>
      ) : null}

      <Columns
        main={<>
      <View style={s.hero}>
        <Overline light>Start small</Overline>
        <Text style={s.heroTitle} accessibilityRole="header">{title}</Text>
        <Text style={s.heroSub}>Just {mins} minutes. Then decide: stop, or keep going.</Text>
        <View style={s.pills} accessibilityRole="radiogroup">
          {FOCUS_PRESETS.map((m) => (
            <Pressable key={m} onPress={() => setMins(m)} accessibilityRole="radio" accessibilityState={{ selected: mins === m }} style={[s.pill, mins === m && s.pillOn]}>
              <Text style={[s.pillText, mins === m && { color: color.text }]}>{m} min</Text>
            </Pressable>
          ))}
        </View>
        <Button kind="onDark" icon="play" label={`Start ${mins} min`} onPress={() => store.startFocus(title, task?.id ?? null, mins)} />
      </View>

      <Card style={{ padding: 0, gap: 0 }}>
        <Text style={s.h3}>Recent sessions</Text>
        {recent.length === 0 ? <Text style={s.empty}>No sessions yet. Your first one can be 5 minutes.</Text> : recent.map((r) => (
          <View key={r.id} style={s.trow}>
            <View style={s.iconBox}><Icon name="clock" size={18} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.rowText}>{r.title}</Text>
              <Text style={s.small}>{whenLabel(r.startedAt, store.today)}</Text>
            </View>
            <Text style={s.strong}>{r.minutes} min</Text>
          </View>
        ))}
      </Card>

        </>}
        side={<>
      <Card style={{ padding: 0, gap: 0 }}>
        <Text style={s.h3}>Parked thoughts</Text>
        {store.thoughts.length === 0 ? <Text style={s.empty}>Thoughts you park during a session land here.</Text> : [...store.thoughts].reverse().map((t) => (
          <View key={t.id} style={s.trow}>
            <View style={s.iconBox}><Icon name="edit-2" size={16} /></View>
            <Text style={[s.rowText, { flex: 1 }]}>{t.text}</Text>
            <Pressable onPress={() => store.deleteThought(t.id)} accessibilityRole="button" accessibilityLabel={`Delete thought: ${t.text}`} hitSlop={8}>
              <Icon name="x" size={18} tint={color.text2} />
            </Pressable>
          </View>
        ))}
      </Card>

      <Card style={s.noteRow}>
        <Icon name="bell" size={18} />
        <Text style={[s.small, { flex: 1 }]}>During a session, non-urgent reminders are held and delivered when you finish.</Text>
      </Card>
        </>}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 32, maxWidth: 720, width: '100%', alignSelf: 'center' },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  hero: { backgroundColor: color.accent, borderRadius: radius.xl, padding: space.xl, gap: space.sm },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '600' },
  heroSub: { color: 'rgba(255,255,255,0.75)', fontSize: font.small },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: space.sm },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' },
  pillOn: { backgroundColor: '#fff', borderColor: '#fff' },
  pillText: { color: '#fff', fontSize: font.small, fontWeight: '500' },
  h3: { fontSize: font.h2, fontWeight: '600', color: color.text, paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: 4 },
  empty: { fontSize: font.small, color: color.text2, padding: space.lg, paddingTop: space.sm },
  trow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 56 },
  iconBox: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  rowText: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  strong: { fontSize: font.body, fontWeight: '700', color: color.text },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
