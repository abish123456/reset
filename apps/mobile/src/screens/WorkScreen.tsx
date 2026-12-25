import { addDays, clockLabel, dayLabel, focusLabel, localDay, weekStart, workWeek, type WorkShare } from '@reset/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { RunningWork } from '../components/RunningWork';
import { BackButton, Button, Card, Icon, NumberField, Overline, Pills, ScreenTitle } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Hours and minutes only: seconds are noise in a report. */
const spent = (sec: number) => focusLabel(Math.floor(sec / 60));

/** Time on tasks: the timer, the week by day, project and task, and the projects themselves. */
export function WorkScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const [back, setBack] = useState(0); // Weeks before this one.
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [forTask, setForTask] = useState('');
  const [minutes, setMinutes] = useState<number | null>(null);

  const day = addDays(weekStart(store.today), -7 * back);
  const week = workWeek(store.workEntries, store.tasks, store.projects, day, store.workRun, new Date());
  const most = Math.max(1, ...week.days.map((d) => d.seconds));
  const open = [...store.lists.today, ...store.lists.tomorrow];
  const recent = store.workEntries.filter((e) => weekStart(localDay(new Date(e.startedAt))) === week.from).reverse().slice(0, 12);
  const title = (id: string, fallback: string) => store.tasks.find((t) => t.id === id)?.title ?? fallback;

  const shares = (label: string, rows: WorkShare[]) => (rows.length ? (
    <View style={{ gap: space.xs }}>
      <Overline>{label}</Overline>
      {rows.map((r) => (
        <View key={r.id ?? 'none'} style={s.line}>
          <Text style={[s.body, { flex: 1 }]} numberOfLines={1}>{r.name}</Text>
          <Text style={s.body}>{spent(r.seconds)}</Text>
        </View>
      ))}
    </View>
  ) : null);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <BackButton onPress={onBack} />
      <ScreenTitle overline="Work" title="Work timer" />
      <RunningWork />

      <Card style={{ gap: space.sm }}>
        <Overline>Start a task</Overline>
        {open.length === 0 ? <Text style={s.small}>No open tasks. Add one with the + button, then start it here.</Text> : null}
        {open.filter((t) => t.id !== store.workRun?.taskId).map((t) => (
          <View key={t.id} style={s.line}>
            <Text style={[s.body, { flex: 1 }]} numberOfLines={2}>{t.title}</Text>
            <Pressable onPress={() => void store.startWork(t.id)} accessibilityRole="button" accessibilityLabel={`Start timer for ${t.title}`} style={s.go}>
              <Icon name="play" size={18} />
            </Pressable>
          </View>
        ))}
      </Card>

      <Card style={{ gap: space.md }}>
        <View style={s.line}>
          <Pressable onPress={() => setBack(back + 1)} accessibilityRole="button" accessibilityLabel="Week before" style={s.go}><Icon name="chevron-left" size={18} /></Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Overline>{back === 0 ? 'This week' : back === 1 ? 'Last week' : `${back} weeks ago`}</Overline>
            <Text style={s.total}>{spent(week.total)}</Text>
          </View>
          <Pressable onPress={() => setBack(back - 1)} disabled={back === 0} accessibilityRole="button" accessibilityLabel="Week after" style={[s.go, back === 0 && { opacity: 0.3 }]}><Icon name="chevron-right" size={18} /></Pressable>
        </View>
        <View style={s.bars}>
          {week.days.map((d, i) => (
            <View key={d.day} style={s.barCol} accessibilityLabel={`${DAYS[i]} ${spent(d.seconds)}`}>
              <View style={s.track}><View style={[s.bar, { height: `${Math.round((d.seconds / most) * 100)}%` }]} /></View>
              <Text style={[s.small, d.day === store.today && { color: color.text, fontWeight: '700' }]}>{DAYS[i]}</Text>
            </View>
          ))}
        </View>
        {shares('By project', week.projects)}
        {shares('By task', week.tasks)}
      </Card>

      {recent.length ? (
        <Card style={{ gap: space.sm }}>
          <Overline>Recorded</Overline>
          {recent.map((e) => (
            <View key={e.id} style={s.line}>
              <View style={{ flex: 1 }}>
                <Text style={s.body} numberOfLines={1}>{title(e.taskId, e.title)}</Text>
                <Text style={s.small}>{dayLabel(localDay(new Date(e.startedAt)), store.today)} {clockLabel(e.startedAt)} · {spent(e.seconds)}</Text>
              </View>
              <Pressable onPress={() => void store.removeWorkEntry(e.id)} accessibilityRole="button" accessibilityLabel={`Remove time on ${title(e.taskId, e.title)} at ${clockLabel(e.startedAt)}`} style={s.go}>
                <Icon name="x" size={18} tint={color.text2} />
              </Pressable>
            </View>
          ))}
        </Card>
      ) : null}

      {open.length ? (
        <Card style={{ gap: space.sm }}>
          <Overline>Forgot to start it?</Overline>
          <Pills label="Task" value={forTask} options={open.map((t) => ({ value: t.id, label: t.title }))} onChange={setForTask} />
          <NumberField label="Minutes worked, up to now" value={minutes} unit="min" min={1} max={960} onSave={setMinutes} />
          <Button kind="soft" label="Add this time" disabled={!forTask || !minutes} onPress={() => { void store.addWorkTime(forTask, minutes!); setMinutes(null); setForTask(''); }} />
        </Card>
      ) : null}

      <Card style={{ gap: space.sm }}>
        <Overline>Projects</Overline>
        {store.projects.length === 0 ? <Text style={s.small}>Group tasks to see where your hours go. Pick a task's project from its "…" menu.</Text> : null}
        {store.projects.map((p) => (
          <View key={p.id} style={s.line}>
            <View style={{ flex: 1 }}>
              <Text style={s.body}>{p.name}</Text>
              {p.goal ? <Text style={s.small}>{p.goal}</Text> : null}
            </View>
            <Pressable onPress={() => void store.removeProject(p.id)} accessibilityRole="button" accessibilityLabel={`Remove project ${p.name}`} style={s.go}>
              <Icon name="x" size={18} tint={color.text2} />
            </Pressable>
          </View>
        ))}
        <TextInput value={name} onChangeText={setName} placeholder="New project name" placeholderTextColor={color.text2} style={s.input} accessibilityLabel="New project name" />
        <TextInput value={goal} onChangeText={setGoal} placeholder="What it is for (optional)" placeholderTextColor={color.text2} style={s.input} accessibilityLabel="What the project is for" />
        <Button kind="soft" label="Add project" disabled={!name.trim()} onPress={() => { void store.addProject(name, goal); setName(''); setGoal(''); }} />
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: space.lg, paddingTop: space.md, paddingBottom: 40, gap: space.md, maxWidth: 720, width: '100%', alignSelf: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 36 },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  total: { fontSize: font.title, fontWeight: '700', color: color.text },
  go: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  bars: { flexDirection: 'row', gap: space.sm },
  barCol: { flex: 1, alignItems: 'center', gap: space.xs },
  track: { height: 80, width: '100%', backgroundColor: color.muted, borderRadius: 6, justifyContent: 'flex-end', overflow: 'hidden' },
  bar: { width: '100%', backgroundColor: color.accent, borderRadius: 6 },
  input: { fontSize: font.body, color: color.text, backgroundColor: color.muted, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44 },
});
