import { FORGOTTEN_SEC, formatTracked, runSeconds } from '@reset/core';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../data/store';
import { color, font, space } from '../theme';
import { Button, Card, Overline } from './ui';

/** The timer going on now. Renders nothing when none is. */
export function RunningWork() {
  const store = useStore();
  const [now, setNow] = useState(() => new Date());
  const run = store.workRun;
  useEffect(() => {
    if (!run) return;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [run?.startedAt]);
  if (!run) return null;
  const task = store.tasks.find((t) => t.id === run.taskId);
  const sec = runSeconds(run, now);
  const project = store.projects.find((p) => p.id === task?.projectId);
  return (
    <Card style={{ gap: space.sm }}>
      <Overline>{project ? `Timing · ${project.name}` : 'Timing'}</Overline>
      <Text style={s.title}>{task?.title ?? 'Task'}</Text>
      <Text style={s.time} accessibilityLabel={`Time so far ${formatTracked(sec)}`}>{formatTracked(sec)}</Text>
      {sec >= FORGOTTEN_SEC ? <Text style={s.small}>Running for a long time. If you forgot to stop it, don't count it and add the real time by hand.</Text> : null}
      <View style={s.row}>
        <View style={{ flex: 1 }}><Button label="Pause" icon="pause" onPress={() => void store.stopWork()} /></View>
        <View style={{ flex: 1 }}><Button kind="soft" label="Finish task" icon="check" onPress={() => void store.toggleDone(run.taskId)} /></View>
      </View>
      <Pressable onPress={() => void store.discardWork()} accessibilityRole="button" accessibilityLabel="Don't count this time" style={s.discard}>
        <Text style={s.small}>Don't count this time</Text>
      </Pressable>
    </Card>
  );
}

const s = StyleSheet.create({
  title: { fontSize: font.h2, fontWeight: '600', color: color.text },
  time: { fontSize: font.title, fontWeight: '700', color: color.text, fontVariant: ['tabular-nums'] },
  small: { fontSize: font.small, color: color.text2 },
  row: { flexDirection: 'row', gap: space.sm },
  discard: { alignSelf: 'center', minHeight: 32, justifyContent: 'center' },
});
