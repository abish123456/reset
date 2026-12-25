import { dayLabel, focusLabel, formatDuration, localDay, projectStats, workStatus, workTasks, type Task, type WorkFilter, type WorkStatus } from '@reset/core';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Button, Card, Chip, Icon, Pills } from '../../components/ui';
import { useStore } from '../../data/store';
import { color, font, radius, space } from '../../theme';

const STATUS: Record<WorkStatus, { label: string; tone?: 'ok' | 'warn' }> = {
  pending: { label: 'Pending' }, progress: { label: 'In progress' }, paused: { label: 'Paused', tone: 'warn' }, done: { label: 'Completed', tone: 'ok' },
};
const FILTERS: Array<{ value: WorkFilter; label: string }> = [
  { value: 'all', label: 'All' }, { value: 'pending', label: 'Pending' }, { value: 'progress', label: 'In progress' },
  { value: 'paused', label: 'Paused' }, { value: 'done', label: 'Completed' }, { value: 'parked', label: 'Parked' },
];
const SHOWN_DONE = 30;
/** From this window width there is room for a column each, as on a computer. */
const TABLE_FROM = 1200;

export const spent = (sec: number) => focusLabel(Math.floor(sec / 60));

export interface TaskFilters {
  filter: WorkFilter;
  /** A project's id, '' for tasks in none, or 'any'. */
  project: string;
  search: string;
}

/** Every work task with where it stands, and a way to start, pause or finish it. */
export function TasksTab({ filters, onFilters, wide, onAdd, onMenu, onWhy }: { filters: TaskFilters; onFilters: (f: TaskFilters) => void; wide: boolean; onAdd: () => void; onMenu: (id: string) => void; onWhy: (id: string) => void }) {
  const store = useStore();
  const table = useWindowDimensions().width >= TABLE_FROM;
  const [more, setMore] = useState(false);
  const set = (patch: Partial<TaskFilters>) => onFilters({ ...filters, ...patch });
  const project = filters.project === 'any' ? 'any' : filters.project || null;
  const view = workTasks(store.tasks, store.projects, store.workRun, store.today, { filter: filters.filter, project, search: filters.search });
  // Old finished tasks would bury everything else, so only the newest show until asked.
  let finished = 0;
  const list = more ? view.list : view.list.filter((t) => t.status !== 'done' || ++finished <= SHOWN_DONE);
  const name = (t: Task) => store.projects.find((p) => p.id === t.projectId)?.name ?? 'Inbox';

  const dayOf = (iso: string) => dayLabel(localDay(new Date(iso)), store.today);
  const meta = (t: Task) => {
    const parts = [name(t)];
    if (t.estimateMin) parts.push(`${formatDuration(t.estimateMin)} planned`);
    if (t.workedSec >= 60) parts.push(`${spent(t.workedSec)} worked`);
    if (t.createdAt) parts.push(`Added ${dayOf(t.createdAt)}`);
    if (t.status === 'done' && t.completedAt) parts.push(`Done ${dayOf(t.completedAt)}`);
    else if (t.dueDate && t.dueDate !== store.today) parts.push(`Due ${dayLabel(t.dueDate, store.today)}`);
    return parts.join(' · ');
  };
  const why = (t: Task) => (t.missed && t.status !== 'done' && !t.parked ? (
    <Pressable onPress={() => onWhy(t.id)} accessibilityRole="button" accessibilityLabel={`Why was ${t.title} missed?`} hitSlop={8}>
      <Text style={s.why}>Missed · Why?</Text>
    </Pressable>
  ) : null);

  const act = (icon: 'play' | 'pause' | 'check' | 'rotate-ccw', label: string, spoken: string, onPress: () => void, main?: boolean) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken} style={[s.act, main && s.actMain]}>
      <Icon name={icon} size={14} tint={main ? '#fff' : color.text} />
      <Text style={[s.actText, main && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );

  const row = (t: Task, i: number) => {
    const status = workStatus(t, store.workRun);
    const chip = t.parked && status !== 'done' ? <Chip label="Parked" /> : <Chip label={STATUS[status].label} tone={STATUS[status].tone} />;
    return (
      <View key={t.id} style={[s.row, wide && s.rowWide, table && s.rowTable, i > 0 && s.rowBorder]}>
        {table ? (
          <>
            <View style={s.colTask}>
              <Text style={[s.body, status === 'done' && s.done]}>{t.title}</Text>
              {why(t)}
            </View>
            <Text style={[s.small, s.colProject]} numberOfLines={1}>{name(t)}</Text>
            <View style={s.colStatus}>{chip}</View>
            <Text style={[s.small, s.colDate]}>{t.workedSec >= 60 ? spent(t.workedSec) : '–'}</Text>
            <Text style={[s.small, s.colDate]}>{t.createdAt ? dayOf(t.createdAt) : '–'}</Text>
            <Text style={[s.small, s.colDate]}>{t.status === 'done' && t.completedAt ? dayOf(t.completedAt) : '–'}</Text>
          </>
        ) : (
          <View style={[{ gap: 2 }, wide && { flex: 1 }]}>
            <View style={s.line}>
              <Text style={[s.body, { flex: 1 }, status === 'done' && s.done]}>{t.title}</Text>
              {chip}
            </View>
            <Text style={s.small}>{meta(t)}</Text>
            {why(t)}
          </View>
        )}
        <View style={[s.acts, table && s.colActs]}>
          {status === 'done' ? act('rotate-ccw', 'Reopen', `Reopen ${t.title}`, () => void store.toggleDone(t.id))
            : t.parked ? act('rotate-ccw', 'Bring back', `Bring back ${t.title}`, () => void store.unpark(t.id))
            : (
              <>
                {status === 'progress' ? act('pause', 'Pause', `Pause ${t.title}`, () => void store.stopWork(), true)
                  : act('play', status === 'paused' ? 'Resume' : 'Start', `Start timer for ${t.title}`, () => void store.startWork(t.id), true)}
                {act('check', 'Done', `Finish ${t.title}`, () => void store.toggleDone(t.id))}
              </>
            )}
          <Pressable onPress={() => onMenu(t.id)} accessibilityRole="button" accessibilityLabel={`More actions for ${t.title}`} style={s.more}>
            <Icon name="more-horizontal" size={18} tint={color.text2} />
          </Pressable>
        </View>
      </View>
    );
  };

  const all = workTasks(store.tasks, store.projects, store.workRun, store.today, { filter: 'all', project: 'any', search: '' }).counts;
  const total = all.all;
  const inMoving = store.projects.filter((p) => projectStats(p.id, store.tasks, store.today).open > 0).length;
  const cards: Array<[string, number, string]> = [
    ['Projects', store.projects.length, `${inMoving} with open tasks`],
    ['Total tasks', total, 'Across all'],
    ['Completed', all.done, `${total ? Math.round((all.done / total) * 100) : 0}% finished`],
    ['In progress', all.progress, 'Timer running'],
    ['Paused', all.paused, 'Timer stopped'],
    ['Pending', all.pending, 'Waiting to start'],
  ];

  return (
    <>
      {wide ? (
        <View style={s.stats}>
          {cards.map(([label, n, sub]) => (
            <View key={label} style={s.stat} accessible accessibilityLabel={`${label}: ${n}. ${sub}`}>
              <Text style={s.small}>{label}</Text>
              <Text style={s.number}>{n}</Text>
              <Text style={s.small}>{sub}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <TextInput value={filters.search} onChangeText={(v) => set({ search: v })} placeholder="Search tasks" placeholderTextColor={color.text2} style={s.input} accessibilityLabel="Search tasks" />
      {store.projects.length ? (
        <Pills label="Show project" value={filters.project} onChange={(v) => set({ project: v })}
          options={[{ value: 'any', label: 'All projects' }, ...store.projects.map((p) => ({ value: p.id, label: p.name })), { value: '', label: 'Inbox' }]} />
      ) : null}
      <Pills label="Status" value={filters.filter} onChange={(v) => { set({ filter: v }); setMore(false); }}
        options={FILTERS.map((f) => ({ value: f.value, label: `${f.label} ${view.counts[f.value]}` }))} />

      <Card style={s.list}>
        {list.length === 0 ? (
          <View style={{ padding: space.lg, gap: space.sm }}>
            <Text style={s.body}>No tasks here</Text>
            <Text style={s.small}>{filters.filter === 'parked' ? 'Parked tasks wait here. Nothing is deleted.' : 'Nothing matches. Try another status, or add a task.'}</Text>
            <Button kind="soft" icon="plus" label="Add a task" onPress={onAdd} />
          </View>
        ) : (
          <>
            {table ? (
              <View style={[s.row, s.rowTable, s.head]}>
                <Text style={[s.th, s.colTask]}>Task</Text>
                <Text style={[s.th, s.colProject]}>Project</Text>
                <Text style={[s.th, s.colStatus]}>Status</Text>
                <Text style={[s.th, s.colDate]}>Work time</Text>
                <Text style={[s.th, s.colDate]}>Created</Text>
                <Text style={[s.th, s.colDate]}>Completed</Text>
                <Text style={[s.th, s.colActs]}>Action</Text>
              </View>
            ) : null}
            {list.map((t, i) => row(t, table ? i + 1 : i))}
          </>
        )}
      </Card>
      {view.list.length > list.length ? <Button kind="soft" label={`Show ${view.list.length - list.length} more`} onPress={() => setMore(true)} /> : null}
    </>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  stat: { flexGrow: 1, flexBasis: 130, backgroundColor: color.surface, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, padding: space.md, gap: 2 },
  number: { fontSize: font.title, fontWeight: '700', color: color.text },
  input: { fontSize: font.body, color: color.text, backgroundColor: color.surface, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44 },
  list: { padding: 0, gap: 0, overflow: 'hidden' },
  row: { padding: space.lg, gap: space.sm },
  rowWide: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  rowBorder: { borderTopWidth: 1, borderTopColor: color.border },
  rowTable: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  head: { paddingVertical: space.sm },
  th: { fontSize: 12, fontWeight: '600', color: color.text2 },
  colTask: { flex: 1, gap: 2 },
  colProject: { width: 90 },
  colStatus: { width: 96, alignItems: 'flex-start' },
  colDate: { width: 76 },
  colActs: { width: 214 },
  why: { fontSize: font.small, color: '#7A5410', fontWeight: '600', textDecorationLine: 'underline' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  done: { color: color.text2, textDecorationLine: 'line-through' },
  acts: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  act: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: color.muted },
  actMain: { backgroundColor: color.accent },
  actText: { fontSize: 14, fontWeight: '600', color: color.text },
  more: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: 'auto' },
});
