import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { RunningWork } from '../components/RunningWork';
import { WIDE_FROM } from '../components/Sidebar';
import { BackButton, Button, ScreenTitle } from '../components/ui';
import { useStore } from '../data/store';
import { color, space } from '../theme';
import { Attendance } from './work/Attendance';
import { ProjectsTab } from './work/ProjectsTab';
import { TasksTab, type TaskFilters } from './work/TasksTab';
import { TimeTab } from './work/TimeTab';

export type WorkTab = 'tasks' | 'projects' | 'time' | 'attendance';

const SUBTITLE: Record<WorkTab, string> = { tasks: 'Tasks with a timer', projects: 'What they add up to', time: 'Where the hours went', attendance: 'Attendance and leave' };

/**
 * One place for work. Tasks, Projects and Time come with the work timer, Attendance with the office
 * part; whichever is switched off stays out of sight.
 */
export function WorkScreen({ tab, onTab, onBack, onMenu, onDetails, onAdd, onWhy }: {
  tab: WorkTab; onTab: (t: WorkTab) => void; onBack: () => void; onMenu: (id: string) => void; onDetails: () => void; onAdd: (projectId: string | null) => void; onWhy: (id: string) => void;
}) {
  const store = useStore();
  const wide = useWindowDimensions().width >= WIDE_FROM;
  const [filters, setFilters] = useState<TaskFilters>({ filter: 'all', project: 'any', search: '' });
  const tabs: Array<{ key: WorkTab; label: string }> = [
    ...(store.modules.work ? [{ key: 'tasks' as const, label: 'Tasks' }, { key: 'projects' as const, label: 'Projects' }, { key: 'time' as const, label: 'Time' }] : []),
    ...(store.modules.office ? [{ key: 'attendance' as const, label: 'Attendance' }] : []),
  ];
  const shown = tabs.find((t) => t.key === tab)?.key ?? tabs[0]?.key;
  // A project that has since been removed cannot stay picked.
  const project = filters.project === 'any' || store.projects.some((p) => p.id === filters.project) ? filters.project : 'any';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentContainerStyle={[s.content, wide && { maxWidth: 1040 }]} keyboardShouldPersistTaps="handled">
      <BackButton onPress={onBack} />
      <ScreenTitle
        overline={shown ? SUBTITLE[shown] : 'Switched off'} title="Work"
        right={shown === 'tasks' ? <Button label="Add task" icon="plus" onPress={() => onAdd(project === 'any' || !project ? null : project)} /> : undefined}
      />
      {tabs.length > 1 ? (
        <View style={s.seg} accessibilityRole="tablist">
          {tabs.map((t) => (
            <Pressable key={t.key} onPress={() => onTab(t.key)} style={[s.segBtn, shown === t.key && s.segOn]} accessibilityRole="tab" accessibilityState={{ selected: shown === t.key }} aria-selected={shown === t.key} accessibilityLabel={t.label}>
              <Text style={[s.segText, shown === t.key && { color: '#fff' }]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {store.modules.work ? <RunningWork /> : null}

      {shown === 'tasks' ? <TasksTab filters={{ ...filters, project }} onFilters={setFilters} wide={wide} onAdd={() => onAdd(project === 'any' || !project ? null : project)} onMenu={onMenu} onWhy={onWhy} />
        : shown === 'projects' ? <ProjectsTab wide={wide} onOpen={(id) => { setFilters({ filter: 'all', project: id, search: '' }); onTab('tasks'); }} onAdd={onAdd} />
        : shown === 'time' ? <TimeTab />
        : shown === 'attendance' ? <Attendance onDetails={onDetails} />
        : <Text style={s.segText}>Switch on the work timer or Office in Settings to use this.</Text>}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: space.lg, paddingTop: space.md, paddingBottom: 40, gap: space.md, maxWidth: 720, width: '100%', alignSelf: 'center' },
  seg: { flexDirection: 'row', backgroundColor: color.muted, borderRadius: 12, padding: 3, gap: 2 },
  segBtn: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  segOn: { backgroundColor: color.accent },
  segText: { fontSize: 13, fontWeight: '500', color: color.text2 },
});
