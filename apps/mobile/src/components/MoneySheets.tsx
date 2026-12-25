import { EXPENSE_CATEGORIES, PAY_METHODS, inr, type ExpenseCategory, type PauseTag, type PayMethod } from '@reset/core';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';
import { Button, Icon } from './ui';

const toNumber = (v: string) => Number(v.replace(/[^0-9.]/g, '')) || 0;

function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  // A real pixel limit: a percentage maxHeight resolves against the content-sized parent and clips the sheet.
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.scrim} onPress={onClose} accessibilityLabel={`Close ${title}`} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={[s.sheet, { maxHeight: height * 0.9 }]} contentContainerStyle={{ gap: space.lg, padding: space.xl, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
          <View style={s.row}>
            <Text style={s.h2} accessibilityRole="header">{title}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close"><Icon name="x" size={22} /></Pressable>
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Pills<T extends string>({ options, value, onChange, label }: { options: readonly T[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <View style={s.pills} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onChange(o)} accessibilityRole="radio" accessibilityState={{ selected: value === o }} accessibilityLabel={o} style={[s.pill, value === o && s.pillOn]}>
          <Text style={[s.pillText, value === o && { color: '#fff' }]}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Add an expense by hand. (Quick add can also save one from "chai 20".) */
export function ExpenseSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const store = useStore();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food and drink');
  const [pay, setPay] = useState<PayMethod>('UPI');
  const n = toNumber(amount);
  const ok = title.trim().length > 0 && n > 0;
  const close = () => { setTitle(''); setAmount(''); onClose(); };
  const save = async () => { if (!ok) return; await store.addExpense({ title, amount: n, category, pay }); close(); };
  return (
    <Sheet visible={visible} title="Add expense" onClose={close}>
      <TextInput value={title} onChangeText={setTitle} autoFocus placeholder="What was it?" placeholderTextColor={color.text2} style={s.input} accessibilityLabel="Expense name" returnKeyType="next" />
      <TextInput value={amount} onChangeText={setAmount} placeholder="Amount in ₹" placeholderTextColor={color.text2} keyboardType="decimal-pad" style={s.input} accessibilityLabel="Amount in rupees" onSubmitEditing={save} />
      <Text style={s.label}>Category</Text>
      <Pills options={EXPENSE_CATEGORIES} value={category} onChange={setCategory} label="Category" />
      <Text style={s.label}>Paid with</Text>
      <Pills options={PAY_METHODS} value={pay} onChange={setPay} label="Paid with" />
      <Button label={ok ? `Save ${inr(n)}` : 'Save expense'} onPress={save} disabled={!ok} />
    </Sheet>
  );
}

/** Put a purchase on hold for 24 hours. */
export function PauseSheet({ visible, onClose, onStarted }: { visible: boolean; onClose: () => void; onStarted: (title: string) => void }) {
  const store = useStore();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [tag, setTag] = useState<PauseTag>('Want');
  const n = toNumber(amount);
  const ok = title.trim().length > 0 && n > 0;
  const close = () => { setTitle(''); setAmount(''); setTag('Want'); onClose(); };
  const save = async () => { if (!ok) return; const t = title.trim(); await store.pausePurchase({ title: t, amount: n, tag }); close(); onStarted(t); };
  return (
    <Sheet visible={visible} title="Pause a purchase" onClose={close}>
      <Text style={s.note}>Not buying it yet. You decide in 24 hours, and we remind you when the time is up.</Text>
      <TextInput value={title} onChangeText={setTitle} autoFocus placeholder="What do you want to buy?" placeholderTextColor={color.text2} style={s.input} accessibilityLabel="What you want to buy" returnKeyType="next" />
      <TextInput value={amount} onChangeText={setAmount} placeholder="Price in ₹" placeholderTextColor={color.text2} keyboardType="decimal-pad" style={s.input} accessibilityLabel="Price in rupees" onSubmitEditing={save} />
      <Text style={s.label}>This is a</Text>
      <Pills options={['Need', 'Want', 'Impulse'] as const} value={tag} onChange={setTag} label="This is a" />
      <Button label={ok ? `Pause ${inr(n)} for 24 hours` : 'Pause for 24 hours'} onPress={save} disabled={!ok} />
    </Sheet>
  );
}

/** Weekly and daily limits, and the optional savings goal. */
export function MoneySetupSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const store = useStore();
  const m = store.money;
  const [daily, setDaily] = useState(String(m.dailyLimit));
  const [weekly, setWeekly] = useState(String(m.weeklyLimit));
  const [wants, setWants] = useState(m.wantsBudget ? String(m.wantsBudget) : '');
  const [goalName, setGoalName] = useState(m.goalName);
  const [goalTarget, setGoalTarget] = useState(m.goalTarget ? String(m.goalTarget) : '');
  const save = async () => {
    await store.setMoney({
      dailyLimit: Math.max(0, toNumber(daily)), weeklyLimit: Math.max(0, toNumber(weekly)),
      goalName: goalName.trim(), goalTarget: toNumber(goalTarget), wantsBudget: Math.max(0, toNumber(wants)),
    });
    onClose();
  };
  return (
    <Sheet visible={visible} title="Limits and goal" onClose={onClose}>
      <Text style={s.label}>Daily limit (₹)</Text>
      <TextInput value={daily} onChangeText={setDaily} keyboardType="number-pad" style={s.input} accessibilityLabel="Daily limit in rupees" />
      <Text style={s.label}>Weekly limit (₹)</Text>
      <TextInput value={weekly} onChangeText={setWeekly} keyboardType="number-pad" style={s.input} accessibilityLabel="Weekly limit in rupees" />
      <Text style={s.label}>Wants budget for a month (₹, optional)</Text>
      <TextInput value={wants} onChangeText={setWants} placeholder="Shopping and fun" placeholderTextColor={color.text2} keyboardType="number-pad" style={s.input} accessibilityLabel="Monthly budget for wants in rupees" />
      <Text style={s.label}>Savings goal (optional)</Text>
      <TextInput value={goalName} onChangeText={setGoalName} placeholder="e.g. Weekend trip" placeholderTextColor={color.text2} style={s.input} accessibilityLabel="Savings goal name" />
      <TextInput value={goalTarget} onChangeText={setGoalTarget} placeholder="Target in ₹" placeholderTextColor={color.text2} keyboardType="number-pad" style={s.input} accessibilityLabel="Savings goal target in rupees" />
      <Text style={s.note}>Going over a limit turns the bar amber. It is information, not a failure.</Text>
      <Button label="Save" onPress={save} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: color.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxWidth: 560, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  h2: { fontSize: 20, fontWeight: '700', color: color.text },
  input: { fontSize: 17, color: color.text, backgroundColor: color.bg, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, paddingHorizontal: 14, paddingVertical: 14 },
  label: { fontSize: font.small, color: color.text2, fontWeight: '600' },
  note: { fontSize: font.small, color: color.text2 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: color.muted },
  pillOn: { backgroundColor: color.accent },
  pillText: { fontSize: 14, fontWeight: '600', color: color.text },
});
