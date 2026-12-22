import { parseQuickAdd } from '@reset/core';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';
import { Button, Chip, Icon, Overline } from './ui';

const LABEL = { expense: 'Looks like an expense', task: 'Looks like a task', water: 'Looks like water', activity: 'Log an activity', reading: 'Log reading', note: 'Save to inbox' } as const;

export function QuickAddSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const store = useStore();
  const [text, setText] = useState('');
  const [big, setBig] = useState(false);
  const parsed = parseQuickAdd(text);
  const canSave = parsed.kind === 'task' ? !!parsed.text : parsed.kind === 'water';

  const close = () => { setText(''); setBig(false); onClose(); };
  const save = async () => {
    if (parsed.kind === 'water') await store.addWater();
    else if (parsed.kind === 'task') await store.addTask({ title: parsed.text, big });
    close();
  };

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
            value={text} onChangeText={setText} autoFocus placeholder="Add a task, or type “chai 20”"
            placeholderTextColor={color.text2} style={s.input} onSubmitEditing={() => canSave && save()} returnKeyType="done"
            accessibilityLabel="Quick add text"
          />
          {text.trim() ? (
            <View style={{ gap: space.sm }}>
              <Overline>{LABEL[parsed.kind]}</Overline>
              <View style={s.chips}>
                {parsed.kind === 'task' ? <><Chip label="Today" /><Chip label="Inbox" /></> : null}
                {parsed.kind === 'expense' && parsed.expense ? <><Chip tone="ok" label={`₹${parsed.expense.amount}`} /><Chip label={parsed.expense.category} /><Chip label={parsed.expense.pay} /></> : null}
              </View>
              {parsed.kind === 'expense' ? <Text style={s.note}>Money arrives in the next step. For now, type a task or “water”.</Text> : null}
            </View>
          ) : null}
          {parsed.kind === 'task' ? (
            <View style={s.row}>
              <Text style={s.body}>One of today's Big 3</Text>
              <Switch value={big} onValueChange={setBig} trackColor={{ true: color.accent }} accessibilityLabel="Make it one of today's Big 3" />
            </View>
          ) : null}
          <Button label={parsed.kind === 'water' ? 'Add a glass' : parsed.kind === 'expense' ? 'Save expense' : 'Save task'} onPress={save} disabled={!canSave} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: color.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, gap: space.lg, paddingBottom: 32 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  h2: { fontSize: 20, fontWeight: '700', color: color.text },
  input: { fontSize: 17, color: color.text, backgroundColor: color.bg, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, paddingHorizontal: 14, paddingVertical: 14 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  note: { fontSize: font.small, color: color.text2 },
  body: { fontSize: font.body, color: color.text },
});
