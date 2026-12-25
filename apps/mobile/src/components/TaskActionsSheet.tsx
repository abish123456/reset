import { choiceOf } from '@reset/core';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';
import { RepeatPicker } from './RepeatPicker';
import { Icon, Overline, Pills, type IconName } from './ui';

/** The "..." menu for one task. Every action is reversible: nothing here deletes. */
export function TaskActionsSheet({ taskId, onClose, onWhy }: { taskId: string | null; onClose: () => void; onWhy: (id: string) => void }) {
  const store = useStore();
  const task = taskId ? store.tasks.find((t) => t.id === taskId) : undefined;
  if (!task) return <Modal visible={false} transparent />;

  const done = task.status === 'done';
  const act = (fn: () => Promise<void>) => async () => { await fn(); onClose(); };
  const rows: Array<{ icon: IconName; label: string; run: () => void }> = [
    { icon: 'check', label: done ? 'Mark not done' : 'Mark done', run: act(() => store.toggleDone(task.id)) },
    ...(store.modules.work && !done ? [store.workRun?.taskId === task.id
      ? { icon: 'pause' as IconName, label: 'Stop timer', run: act(async () => { await store.stopWork(); }) }
      : { icon: 'play' as IconName, label: 'Start timer', run: act(() => store.startWork(task.id)) }] : []),
    ...(!done ? [{ icon: 'shield' as IconName, label: task.essential ? 'Not essential' : 'Mark as essential', run: act(() => store.toggleEssential(task.id)) }] : []),
    ...(!done && !task.parked ? [{ icon: 'sunrise' as IconName, label: 'Move to tomorrow', run: act(() => store.moveToTomorrow(task.id)) }] : []),
    ...(!done ? [task.parked
      ? { icon: 'rotate-ccw' as IconName, label: 'Bring back to today', run: act(() => store.unpark(task.id)) }
      : { icon: 'archive' as IconName, label: 'Park it (nothing is deleted)', run: act(() => store.park(task.id)) }] : []),
    ...(task.missed && !done ? [{ icon: 'help-circle' as IconName, label: 'What got in the way?', run: () => { onClose(); onWhy(task.id); } }] : []),
  ];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.scrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={s.sheet}>
        <Overline>{task.title}</Overline>
        <RepeatPicker value={choiceOf(task.repeat)} onChange={(v) => void store.setRepeat(task.id, v)} />
        {store.modules.work && store.projects.length ? (
          <Pills label="Project" value={store.projects.some((p) => p.id === task.projectId) ? task.projectId! : ''}
            options={[{ value: '', label: 'No project' }, ...store.projects.map((p) => ({ value: p.id, label: p.name }))]}
            onChange={(v) => void store.setTaskProject(task.id, v || null)} />
        ) : null}
        {rows.map((r) => (
          <Pressable key={r.label} onPress={r.run} style={s.row} accessibilityRole="button" accessibilityLabel={r.label}>
            <Icon name={r.icon} size={20} />
            <Text style={s.label}>{r.label}</Text>
          </Pressable>
        ))}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: color.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, gap: space.sm, paddingBottom: 32, maxWidth: 560, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  label: { fontSize: font.body, color: color.text },
});
