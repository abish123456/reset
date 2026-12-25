import { daysBetween, focusLabel, habitRecord, parseQuickAdd, repeatLabel, type Task, type TaskView } from '@reset/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Columns, useContentWidth } from '../components/Columns';
import { Button, Card, Chip, Icon, Overline } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const VIEWS: Array<{ key: TaskView; label: string }> = [
  { key: 'today', label: 'Today' },
  { key: 'tomorrow', label: 'Tomorrow' },
  { key: 'parked', label: 'Parked' },
  { key: 'done', label: 'Done' },
];

const EMPTY: Record<TaskView, string> = {
  today: 'Nothing open today. Add one small thing, or enjoy the space.',
  tomorrow: 'Nothing planned for tomorrow yet.',
  parked: 'Nothing parked. Parked tasks wait here, nothing is deleted.',
  done: 'Nothing finished yet today.',
};

function meta(t: Task, today: string, project?: string): string {
  const parts: string[] = [];
  if (project) parts.push(project);
  if (t.status !== 'done' && t.dueDate && t.dueDate < today) {
    const n = daysBetween(t.dueDate, today);
    parts.push(`Overdue by ${n} ${n === 1 ? 'day' : 'days'}`);
  }
  if (t.missed && t.status !== 'done') parts.push('Missed today');
  if (t.estimateMin) parts.push(`${t.estimateMin} min`);
  if (t.startTime && t.repeat) parts.push(t.startTime);
  if (project !== undefined && t.workedSec >= 60) parts.push(`${focusLabel(Math.floor(t.workedSec / 60))} worked`);
  return parts.join(' · ');
}

export function TasksScreen({ initialView = 'today', onBack, onWhy, onMenu, onReset }: { initialView?: TaskView; onBack: () => void; onWhy: (id: string) => void; onMenu: (id: string) => void; onReset: () => void }) {
  const store = useStore();
  const [view, setView] = useState<TaskView>(initialView);
  const [text, setText] = useState('');
  const [showAll, setShowAll] = useState(false);
  const width = useContentWidth();
  // Bad Day Mode narrows Today to essentials. Nothing is hidden for good: "Show everything" brings it back.
  const narrow = store.badDay && !showAll;
  const lists = narrow ? { ...store.lists, today: store.lists.today.filter((t) => t.essential) } : store.lists;
  const list = lists[view];
  // Undefined while the work timer is off, so rows look as before.
  const projectOf = (t: Task) => (store.modules.work ? store.projects.find((p) => p.id === t.projectId)?.name ?? '' : undefined);

  const habitLine = (t: Task) => {
    const r = habitRecord(store.tasks, t, store.today, store.protectedDays);
    return `${repeatLabel(t.repeat!)}${r.due ? ` · done ${r.done} of last ${r.due}` : ''}`;
  };

  const add = async () => {
    const p = parseQuickAdd(text, 'task', store.today);
    if (!p.title) return;
    await store.addTask({ title: p.title, estimateMin: p.estimateMin, dueDate: p.dueDate ?? store.today, repeat: p.repeat });
    setText('');
    setView('today');
    if (store.badDay) setShowAll(true); // a task you just added should not vanish from the list
  };

  return (
    <ScrollView style={s.page} contentContainerStyle={[s.content, width]} keyboardShouldPersistTaps="handled">
      <View style={s.head}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to Home" style={s.back}><Icon name="chevron-left" size={24} /></Pressable>
        <View style={{ flex: 1 }}>
          <Overline>{`${lists.today.length} open today`}</Overline>
          <Text style={s.title} accessibilityRole="header">Tasks</Text>
        </View>
      </View>

      <View style={s.addRow}>
        <TextInput
          value={text} onChangeText={setText} onSubmitEditing={add} placeholder="Add a task, press Enter" placeholderTextColor={color.text2}
          style={s.input} accessibilityLabel="New task" returnKeyType="done"
        />
        <Button label="Add" onPress={add} disabled={!text.trim()} />
      </View>

      {store.badDay ? (
        <Card tone="warn" style={{ gap: 4 }}>
          <Text style={s.warnTitle}>Bad Day Mode is on</Text>
          <Text style={s.warnSub}>{narrow ? 'Today shows only your essentials. Everything else is safe and waiting.' : 'Showing everything, as you asked.'}</Text>
          <Pressable onPress={() => setShowAll(!showAll)} accessibilityRole="button" accessibilityLabel={narrow ? 'Show everything' : 'Show essentials only'}>
            <Text style={s.why}>{narrow ? 'Show everything' : 'Show essentials only'}</Text>
          </Pressable>
        </Card>
      ) : null}

      <Columns
        main={<>
      <View style={s.seg} accessibilityRole="tablist">
        {VIEWS.map((v) => (
          <Pressable key={v.key} onPress={() => setView(v.key)} style={[s.segBtn, view === v.key && s.segOn]} accessibilityRole="tab" accessibilityState={{ selected: view === v.key }}>
            <Text style={[s.segText, view === v.key && { color: '#fff' }]}>{v.label} {lists[v.key].length}</Text>
          </Pressable>
        ))}
      </View>

      <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
        {list.length === 0 ? (
          <Text style={s.empty}>{narrow && view === 'today' ? 'No essentials today. Rest counts. Mark a task essential from its “…” menu if one must happen.' : EMPTY[view]}</Text>
        ) : (
          list.map((t, i) => (
            <View key={t.id} style={[s.row, i > 0 && s.rowBorder]}>
              <Pressable onPress={() => store.toggleDone(t.id)} accessibilityRole="checkbox" accessibilityState={{ checked: t.status === 'done' }} accessibilityLabel={t.title} hitSlop={8}>
                <View style={[s.box, t.status === 'done' && s.boxOn]}>{t.status === 'done' ? <Icon name="check" size={14} tint="#fff" /> : null}</View>
              </Pressable>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[s.rowText, t.status === 'done' && s.done]}>{t.title}</Text>
                {meta(t, store.today, projectOf(t)) ? <Text style={s.small}>{meta(t, store.today, projectOf(t))}</Text> : null}
                {t.repeat && t.seriesId === store.stepHabit?.seriesId ? <Text style={s.small}>Ticks itself from your steps</Text> : null}
                {store.workRun?.taskId === t.id ? <Chip tone="ok" label="Timer running" /> : null}
                {t.repeat ? <Text style={s.small}>{habitLine(t)}</Text> : null}
                {t.doneMinimum ? <Chip tone="ok" label="Smallest version counted" /> : null}
                {t.essential && t.status !== 'done' ? <Chip label="Essential" /> : null}
              </View>
              {t.missed && t.status !== 'done' ? (
                <Pressable onPress={() => onWhy(t.id)} accessibilityRole="button" accessibilityLabel={`Why was ${t.title} missed?`}><Text style={s.why}>Why?</Text></Pressable>
              ) : null}
              {store.modules.work && t.status !== 'done' ? (
                <Pressable onPress={() => void (store.workRun?.taskId === t.id ? store.stopWork() : store.startWork(t.id))} accessibilityRole="button" accessibilityLabel={store.workRun?.taskId === t.id ? `Stop timer for ${t.title}` : `Start timer for ${t.title}`} hitSlop={8}>
                  <Icon name={store.workRun?.taskId === t.id ? 'pause' : 'play'} size={20} />
                </Pressable>
              ) : null}
              <Pressable onPress={() => onMenu(t.id)} accessibilityRole="button" accessibilityLabel={`More actions for ${t.title}`} hitSlop={8}><Icon name="more-horizontal" size={20} tint={color.text2} /></Pressable>
            </View>
          ))
        )}
      </Card>

        </>}
        side={<>
      {width.maxWidth > 720 ? (
        <Card style={{ gap: space.sm }}>
          <Text style={s.cardTitle}>At a glance</Text>
          {VIEWS.map((v) => (
            <View key={v.key} style={s.kv}>
              <Text style={s.small}>{v.label}</Text>
              <Text style={s.rowText}>{lists[v.key].length}</Text>
            </View>
          ))}
          <Text style={s.small}>Daily Reset at 21:00 helps you move what is left.</Text>
          <Button kind="soft" label="Start Daily Reset" onPress={onReset} />
        </Card>
      ) : null}
      {store.top ? (
        <Text style={s.small}>
          Most common reason so far: {store.top.reason} ({store.top.count} of {store.top.total}). A pattern, not a cause.
        </Text>
      ) : null}
        </>}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 32, maxWidth: 720, width: '100%', alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: font.title, fontWeight: '700', color: color.text, letterSpacing: -0.3 },
  addRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  input: { flex: 1, fontSize: font.body, color: color.text, backgroundColor: color.surface, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, paddingHorizontal: 14, paddingVertical: 12 },
  seg: { flexDirection: 'row', backgroundColor: color.muted, borderRadius: 12, padding: 3, gap: 2 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 9 },
  segOn: { backgroundColor: color.accent },
  segText: { fontSize: 13, fontWeight: '500', color: color.text2 },
  empty: { padding: space.lg, color: color.text2, fontSize: font.body },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 56 },
  rowBorder: { borderTopWidth: 1, borderTopColor: color.border },
  box: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: color.border, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: color.ok, borderColor: color.ok },
  rowText: { fontSize: font.body, color: color.text },
  done: { color: color.text2, textDecorationLine: 'line-through' },
  small: { fontSize: font.small, color: color.text2 },
  cardTitle: { fontSize: font.h2, fontWeight: '600', color: color.text },
  kv: { flexDirection: 'row', justifyContent: 'space-between' },
  warnTitle: { fontWeight: '600', color: '#7A5410' },
  warnSub: { color: '#7A5410', fontSize: font.small },
  why: { fontSize: font.small, color: color.text, textDecorationLine: 'underline', fontWeight: '500' },
});
