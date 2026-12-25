import { WEEKLY_GOALS, projectStats, workWeek } from '@reset/core';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Card, Chip, Icon, Overline, Pills } from '../../components/ui';
import { useStore } from '../../data/store';
import { color, font, radius, space } from '../../theme';
import { spent } from './TasksTab';

/** Each project: how far it is, the time it took this week, and its tasks. */
export function ProjectsTab({ wide, onOpen, onAdd }: { wide: boolean; onOpen: (projectId: string) => void; onAdd: (projectId: string) => void }) {
  const store = useStore();
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const week = workWeek(store.workEntries, store.tasks, store.projects, store.today, store.workRun, new Date());

  return (
    <>
      {store.projects.length === 0 ? <Card><Text style={s.small}>A project groups tasks under one goal, so you can see how far it is and where your hours go.</Text></Card> : null}
      <View style={[s.grid, wide && { flexDirection: 'row', flexWrap: 'wrap' }]}>
        {store.projects.map((p) => {
          const stats = projectStats(p.id, store.tasks, store.today);
          const sec = week.projects.find((x) => x.id === p.id)?.seconds ?? 0;
          return (
            <Card key={p.id} style={[{ gap: space.sm }, wide && s.half]}>
              <View style={s.line}>
                <Icon name="folder" size={20} />
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{p.name}</Text>
                  {p.goal ? <Text style={s.small}>Goal · {p.goal}</Text> : null}
                </View>
                <Chip label={`${stats.pct}%`} tone={stats.pct === 100 ? 'ok' : undefined} />
              </View>
              <View style={s.track} accessibilityRole="progressbar" accessibilityLabel={`${p.name} progress`} accessibilityValue={{ min: 0, max: 100, now: stats.pct }}>
                <View style={[s.fill, { width: `${stats.pct}%` }]} />
              </View>
              <View style={s.line}>
                <Text style={[s.small, { flex: 1 }]}>{stats.done} of {stats.done + stats.open} done · {stats.open} open</Text>
                <Text style={s.small}>{spent(sec)} this week</Text>
              </View>
              <View style={s.line}>
                <View style={{ flex: 1 }}><Button kind="soft" label="Open tasks" onPress={() => onOpen(p.id)} /></View>
                <View style={{ flex: 1 }}><Button kind="soft" icon="plus" label="Task" onPress={() => onAdd(p.id)} /></View>
                <Pressable onPress={() => void store.removeProject(p.id)} accessibilityRole="button" accessibilityLabel={`Remove project ${p.name}`} style={s.remove}>
                  <Icon name="x" size={18} tint={color.text2} />
                </Pressable>
              </View>
            </Card>
          );
        })}
      </View>

      <Card style={{ gap: space.sm }}>
        <Overline>New project</Overline>
        <TextInput value={name} onChangeText={setName} placeholder="Project name" placeholderTextColor={color.text2} style={s.input} accessibilityLabel="New project name" />
        <Text style={s.small}>Which goal does it serve? Pick one, or write your own.</Text>
        <Pills label="Goal" value={goal} onChange={setGoal} options={WEEKLY_GOALS.map((g) => ({ value: g as string, label: g }))} />
        <TextInput value={goal} onChangeText={setGoal} placeholder="What it is for (optional)" placeholderTextColor={color.text2} style={s.input} accessibilityLabel="What the project is for" />
        <Button kind="soft" label="Add project" disabled={!name.trim()} onPress={() => { void store.addProject(name, goal); setName(''); setGoal(''); }} />
        <Text style={s.small}>Removing a project keeps its tasks. They move to Inbox.</Text>
      </Card>
    </>
  );
}

const s = StyleSheet.create({
  grid: { gap: space.md },
  half: { flexGrow: 1, flexBasis: 320 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { fontSize: font.h2, fontWeight: '600', color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  track: { height: 8, backgroundColor: color.muted, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: color.ok },
  remove: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { fontSize: font.body, color: color.text, backgroundColor: color.muted, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44 },
});
