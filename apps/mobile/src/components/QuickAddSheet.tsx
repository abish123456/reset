import { addDays, parseQuickAdd, REPEAT_CHOICES, volumeLabel, weekStart, type QuickAddKind, type RepeatChoice } from '@reset/core';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';
import { RepeatPicker } from './RepeatPicker';
import { Button, Chip, Icon, Overline, Pills, type IconName } from './ui';
import { TimeStepper } from './TimeStepper';

const LABEL = { expense: 'Looks like an expense', task: 'Looks like a task', water: 'Looks like water', activity: 'Log an activity', reading: 'Log reading', note: 'Save to inbox' } as const;

/** A note, a reading or an activity is kept with the parked thoughts, on the Focus screen. */
const KEPT: Partial<Record<QuickAddKind, string>> = { note: '', reading: 'Reading: ', activity: 'Activity: ' };
const PLANNED = [0, 5, 15, 25, 45, 90];

const TYPES: Array<{ kind: QuickAddKind; icon: IconName; label: string }> = [
  { kind: 'task', icon: 'check-circle', label: 'Task' },
  { kind: 'water', icon: 'droplet', label: 'Water' },
  { kind: 'expense', icon: 'credit-card', label: 'Expense' },
  { kind: 'activity', icon: 'activity', label: 'Activity' },
  { kind: 'reading', icon: 'book-open', label: 'Reading' },
  { kind: 'note', icon: 'edit-3', label: 'Note' },
];

export function QuickAddSheet({ visible, projectId = null, onClose }: { visible: boolean; /** The project a new task starts in. */ projectId?: string | null; onClose: () => void }) {
  const store = useStore();
  const { height } = useWindowDimensions();
  const [text, setText] = useState('');
  const [forced, setForced] = useState<QuickAddKind | undefined>(undefined);
  const [big, setBig] = useState(false);
  const [essential, setEssential] = useState(false);
  /** Undefined until tapped, so what was typed ("every day") decides. */
  const [picked, setPicked] = useState<RepeatChoice | null | undefined>(undefined);
  const [time, setTime] = useState<string | null>(null);
  // Undefined until tapped, so the screen it was opened from and the typed words decide.
  const [project, setProject] = useState<string | undefined>(undefined);
  const [planned, setPlanned] = useState<number | undefined>(undefined);
  const [due, setDue] = useState<string | undefined>(undefined);
  const [smallest, setSmallest] = useState('');
  const parsed = parseQuickAdd(text, forced, store.today);
  const repeat = picked === undefined ? parsed.repeat : picked;
  const drinkMl = parsed.ml ?? parsed.glasses * store.waterSettings.cupMl;
  const kept = KEPT[parsed.kind];
  const canSave = parsed.kind === 'task' ? !!parsed.title : parsed.kind === 'water' ? true : parsed.kind === 'expense' ? !!parsed.expense : !!text.trim();
  const work = store.modules.work;
  const chosen = project ?? projectId ?? '';
  const inProject = store.projects.find((p) => p.id === chosen);
  const estimate = planned === undefined ? parsed.estimateMin : planned || null;
  const tomorrow = addDays(store.today, 1);
  const weekEnd = addDays(weekStart(store.today), 6);
  const day = due ?? parsed.dueDate ?? store.today;
  const whens = [{ value: store.today, label: 'Today' }, { value: tomorrow, label: 'Tomorrow' }, ...(weekEnd > tomorrow ? [{ value: weekEnd, label: 'This week' }] : [])];
  const dueLabel = due ? whens.find((w) => w.value === due)?.label : parsed.dueLabel;

  const close = () => {
    setText(''); setForced(undefined); setBig(false); setEssential(false); setPicked(undefined); setTime(null);
    setProject(undefined); setPlanned(undefined); setDue(undefined); setSmallest(''); onClose();
  };
  const save = async () => {
    if (!canSave) return;
    if (parsed.kind === 'water') await store.addWater(drinkMl);
    else if (parsed.kind === 'expense' && parsed.expense) await store.addExpense(parsed.expense);
    else if (parsed.kind === 'task') {
      await store.addTask({
        title: parsed.title, big, essential, estimateMin: estimate, dueDate: day, repeat, startTime: repeat ? time : null,
        projectId: inProject?.id ?? null, minimumVersion: smallest,
      });
    } else if (kept !== undefined) await store.parkThought(kept + text.trim());
    close();
  };
  const saveLabel = parsed.kind === 'water' ? `Add ${volumeLabel(drinkMl)}` : !text.trim() ? 'Save' : parsed.kind === 'expense' ? 'Save expense'
    : parsed.kind === 'task' ? 'Save task' : `Save ${parsed.kind}`;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={s.scrim} onPress={close} accessibilityLabel="Close quick add" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={[s.sheetBox, { maxHeight: height * 0.85 }]} contentContainerStyle={s.sheet} keyboardShouldPersistTaps="handled">
          <View style={s.row}>
            <Text style={s.h2} accessibilityRole="header">Quick add</Text>
            <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close"><Icon name="x" size={22} /></Pressable>
          </View>
          <TextInput
            value={text} onChangeText={(v) => { setText(v); if (!v.trim()) setForced(undefined); }} autoFocus placeholder="Add a task, or type “chai 20”"
            placeholderTextColor={color.text2} style={s.input} onSubmitEditing={save} returnKeyType="done"
            accessibilityLabel="Quick add text"
          />
          <Text style={s.note}>Try “call mom tomorrow”, “walk every day”, “chai 20” or “drank 2 glasses”.</Text>

          {text.trim() ? (
            <View style={{ gap: space.sm }}>
              <Overline>{LABEL[parsed.kind]}</Overline>
              <View style={s.chips}>
                {parsed.kind === 'task' ? (
                  <>
                    <Chip label={dueLabel ?? 'Today'} />
                    {repeat ? <Chip tone="ok" label={REPEAT_CHOICES.find((c) => c.key === repeat)!.label} /> : null}
                    {estimate ? <Chip label={`${estimate} min`} /> : null}
                    <Chip label={inProject?.name ?? 'Inbox'} />
                  </>
                ) : null}
                {kept !== undefined ? <Chip label="Kept with your parked thoughts" /> : null}
                {parsed.kind === 'water' ? <Chip tone="ok" label={volumeLabel(drinkMl)} /> : null}
                {parsed.kind === 'expense' && parsed.expense ? <><Chip tone="ok" label={`₹${parsed.expense.amount}`} /><Chip label={parsed.expense.category} /><Chip label={parsed.expense.pay} /></> : null}
              </View>
              {parsed.kind === 'expense' && !parsed.expense ? <Text style={s.note}>Add an amount, like “chai 20”. Not an expense? Pick Task or Water below.</Text> : null}
            </View>
          ) : null}

          {text.trim() ? (
            <View style={s.types} accessibilityRole="radiogroup">
              {TYPES.map((t) => (
                <Pressable key={t.kind} onPress={() => setForced(t.kind)} accessibilityRole="radio" accessibilityState={{ selected: parsed.kind === t.kind }} accessibilityLabel={`Save as ${t.label}`} style={[s.type, parsed.kind === t.kind && s.typeOn]}>
                  <Icon name={t.icon} size={18} tint={parsed.kind === t.kind ? '#fff' : color.text} />
                  <Text style={[s.typeText, parsed.kind === t.kind && { color: '#fff' }]}>{t.label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {parsed.kind === 'task' ? (
            <>
              {work ? (
                <>
                  {store.projects.length ? (
                    <View style={{ gap: space.sm }}>
                      <Overline>Project</Overline>
                      <Pills label="Project" value={inProject?.id ?? ''} onChange={setProject} options={[...store.projects.map((p) => ({ value: p.id, label: p.name })), { value: '', label: 'Inbox' }]} />
                    </View>
                  ) : null}
                  <View style={{ gap: space.sm }}>
                    <Overline>Planned time</Overline>
                    <Pills label="Planned time" value={estimate ?? 0} onChange={setPlanned} options={PLANNED.map((m) => ({ value: m, label: m ? `${m} min` : 'None' }))} />
                  </View>
                  <View style={{ gap: space.sm }}>
                    <Overline>When</Overline>
                    <Pills label="When" value={day} onChange={setDue} options={whens} />
                  </View>
                </>
              ) : null}
              <View style={{ gap: space.sm }}>
                <Overline>Smallest version (optional)</Overline>
                <TextInput value={smallest} onChangeText={setSmallest} placeholder="The smallest step that still counts" placeholderTextColor={color.text2} style={s.small} accessibilityLabel="Smallest version" />
              </View>
              <RepeatPicker value={repeat} onChange={setPicked} />
              {repeat ? (
                <>
                  <View style={s.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.body}>Remind me</Text>
                      <Text style={s.note}>{time ? 'At this time each time it is due' : 'Off. Turn on to pick a time'}</Text>
                    </View>
                    <Switch value={!!time} onValueChange={(on) => setTime(on ? '09:00' : null)} trackColor={{ true: color.accent }} accessibilityLabel="Remind me" />
                  </View>
                  {time ? <View style={{ flexDirection: 'row' }}><TimeStepper label="Time" value={time} onChange={setTime} /></View> : null}
                </>
              ) : null}
              <View style={s.row}>
                <Text style={s.body}>One of today's Big 3</Text>
                <Switch value={big} onValueChange={setBig} trackColor={{ true: color.accent }} accessibilityLabel="Make it one of today's Big 3" />
              </View>
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.body}>Essential</Text>
                  <Text style={s.note}>Stays on screen in Bad Day Mode</Text>
                </View>
                <Switch value={essential} onValueChange={setEssential} trackColor={{ true: color.accent }} accessibilityLabel="Mark as essential" />
              </View>
            </>
          ) : null}
          <Button label={saveLabel} onPress={save} disabled={!canSave} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheetBox: { flexGrow: 0, backgroundColor: color.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxWidth: 560, width: '100%', alignSelf: 'center' },
  sheet: { padding: space.xl, gap: space.lg, paddingBottom: 32 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  h2: { fontSize: 20, fontWeight: '700', color: color.text },
  input: { fontSize: 17, color: color.text, backgroundColor: color.bg, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, paddingHorizontal: 14, paddingVertical: 14 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  note: { fontSize: font.small, color: color.text2 },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.body, color: color.text, backgroundColor: color.bg, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44 },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  type: { flexGrow: 1, flexBasis: '30%', minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: color.muted },
  typeOn: { backgroundColor: color.accent },
  typeText: { fontSize: 13, fontWeight: '600', color: color.text },
});
