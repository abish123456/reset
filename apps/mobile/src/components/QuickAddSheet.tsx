import { parseQuickAdd, type QuickAddKind } from '@reset/core';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';
import { Button, Chip, Icon, Overline, type IconName } from './ui';

const LABEL = { expense: 'Looks like an expense', task: 'Looks like a task', water: 'Looks like water', activity: 'Log an activity', reading: 'Log reading', note: 'Save to inbox' } as const;

/** What can be saved today. Activities and reading arrive later. */
const TYPES: Array<{ kind: QuickAddKind; icon: IconName; label: string }> = [
  { kind: 'task', icon: 'check-circle', label: 'Task' },
  { kind: 'water', icon: 'droplet', label: 'Water' },
  { kind: 'expense', icon: 'credit-card', label: 'Expense' },
];

export function QuickAddSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const store = useStore();
  const [text, setText] = useState('');
  const [forced, setForced] = useState<QuickAddKind | undefined>(undefined);
  const [big, setBig] = useState(false);
  const [essential, setEssential] = useState(false);
  const parsed = parseQuickAdd(text, forced, store.today);
  const canSave = parsed.kind === 'task' ? !!parsed.title : parsed.kind === 'water' ? true : parsed.kind === 'expense' ? !!parsed.expense : false;

  const close = () => { setText(''); setForced(undefined); setBig(false); setEssential(false); onClose(); };
  const save = async () => {
    if (!canSave) return;
    if (parsed.kind === 'water') await store.addWater(parsed.glasses);
    else if (parsed.kind === 'expense' && parsed.expense) await store.addExpense(parsed.expense);
    else if (parsed.kind === 'task') await store.addTask({ title: parsed.title, big, essential, estimateMin: parsed.estimateMin, dueDate: parsed.dueDate ?? store.today });
    close();
  };
  const saveLabel = parsed.kind === 'water' ? (parsed.glasses > 1 ? `Add ${parsed.glasses} glasses` : 'Add a glass') : !text.trim() ? 'Save' : parsed.kind === 'expense' ? 'Save expense' : 'Save task';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={s.scrim} onPress={close} accessibilityLabel="Close quick add" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.sheet}>
          <View style={s.row}>
            <Text style={s.h2} accessibilityRole="header">Quick add</Text>
            <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close"><Icon name="x" size={22} /></Pressable>
          </View>
          <TextInput
            value={text} onChangeText={(v) => { setText(v); if (!v.trim()) setForced(undefined); }} autoFocus placeholder="Add a task, or type “chai 20”"
            placeholderTextColor={color.text2} style={s.input} onSubmitEditing={save} returnKeyType="done"
            accessibilityLabel="Quick add text"
          />
          <Text style={s.note}>Try “call mom tomorrow”, “write report friday 90 min” or “drank 2 glasses”.</Text>

          {text.trim() ? (
            <View style={{ gap: space.sm }}>
              <Overline>{LABEL[parsed.kind]}</Overline>
              <View style={s.chips}>
                {parsed.kind === 'task' ? (
                  <>
                    <Chip label={parsed.dueLabel ?? 'Today'} />
                    {parsed.estimateMin ? <Chip label={`${parsed.estimateMin} min`} /> : null}
                    <Chip label="Inbox" />
                  </>
                ) : null}
                {parsed.kind === 'water' ? <Chip tone="ok" label={`${parsed.glasses} ${parsed.glasses === 1 ? 'glass' : 'glasses'}`} /> : null}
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
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: color.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, gap: space.lg, paddingBottom: 32, maxWidth: 560, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  h2: { fontSize: 20, fontWeight: '700', color: color.text },
  input: { fontSize: 17, color: color.text, backgroundColor: color.bg, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, paddingHorizontal: 14, paddingVertical: 14 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  note: { fontSize: font.small, color: color.text2 },
  body: { fontSize: font.body, color: color.text },
  types: { flexDirection: 'row', gap: 8 },
  type: { flex: 1, minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: color.muted },
  typeOn: { backgroundColor: color.accent },
  typeText: { fontSize: 13, fontWeight: '600', color: color.text },
});
