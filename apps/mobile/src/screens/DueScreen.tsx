import { DUE_EVERY, billExpenseId, dueWhen, inr, needsAttention, shortDate, type Due, type DueDraft } from '@reset/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DatePicker } from '../components/DatePicker';
import { BackButton, Button, Card, Icon, NumberField, Overline, Pills, ScreenTitle } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const IDEAS = ['Rent', 'Electricity', 'Phone recharge', 'Internet', 'Insurance', 'Licence', 'Subscription'];
const AHEAD = [{ value: 0, label: 'On the day' }, { value: 1, label: '1 day' }, { value: 3, label: '3 days' }, { value: 7, label: '1 week' }, { value: 30, label: '1 month' }];

const everyText = (d: Due) => (d.every === 'days' ? `Every ${d.everyDays} days` : DUE_EVERY.find((e) => e.value === d.every)!.label);
const about = (d: Due) => [d.amount ? `₹${d.amount.toLocaleString('en-IN')}` : null, everyText(d)].filter(Boolean).join(' · ');

/** Bills and renewals: what is due, and the form to add or change one. */
export function DueScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  // Null: no form. An empty string: a new one. Otherwise the id being changed.
  const [editing, setEditing] = useState<string | null>(store.dues.length ? null : '');
  const [doneId, setDoneId] = useState<string | null>(null);

  const open = store.dues.filter((d) => !d.finished);
  const finished = store.dues.filter((d) => d.finished);
  const done = store.dues.find((d) => d.id === doneId && d.undo);
  const paid = done?.undo ? store.expenses.find((e) => e.id === billExpenseId(done.id, done.undo!.date)) : undefined;
  const noPhone = !store.notifSettings.enabled || store.permission === 'denied';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <BackButton onPress={onBack} />
      <ScreenTitle overline="Don't forget" title="Bills & dates" />
      {noPhone ? <Text style={s.warn}>Notifications are off, so your phone will not remind you. Turn them on in Settings.</Text> : null}

      {done ? (
        <Card style={{ backgroundColor: color.okSoft, borderColor: color.okSoft }}>
          <View style={s.line}>
            <Text accessibilityLiveRegion="polite" style={[s.body, { flex: 1, color: color.ok }]}>
              {done.title} done.{done.finished ? '' : ` Next on ${shortDate(done.date, store.today)}.`}{paid ? ` ${inr(paid.amount)} added to Money.` : ''}
            </Text>
            <Button kind="soft" label="Undo" onPress={() => { void store.undoDue(done.id); setDoneId(null); }} />
          </View>
        </Card>
      ) : null}

      {open.map((d) => (
        <Card key={d.id} tone={needsAttention(d, store.today) ? 'warn' : undefined}>
          <View style={s.line}>
            <Pressable onPress={() => setEditing(d.id)} accessibilityRole="button" accessibilityLabel={`Change ${d.title}`} style={{ flex: 1, gap: 2 }}>
              <Text style={s.strong}>{d.title}</Text>
              <Text style={[s.small, needsAttention(d, store.today) && s.late]}>{dueWhen(d.date, store.today)}</Text>
              <Text style={s.small}>{about(d)}</Text>
            </Pressable>
            <Button kind="soft" label="Done" onPress={() => { void store.finishDue(d.id); setDoneId(d.id); }} />
          </View>
        </Card>
      ))}

      {editing === null ? (
        <Button label="Add a bill or date" icon="plus" onPress={() => setEditing('')} />
      ) : (
        <DueForm key={editing} due={store.dues.find((d) => d.id === editing)} onClose={() => setEditing(null)} />
      )}

      {finished.length ? (
        <Card style={{ gap: space.sm }}>
          <Overline>Finished</Overline>
          {finished.map((d) => (
            <View key={d.id} style={s.line}>
              <Text style={[s.body, { flex: 1 }]}>{d.title}</Text>
              <Button kind="soft" label="Undo" onPress={() => void store.undoDue(d.id)} />
              <Pressable onPress={() => void store.removeDue(d.id)} accessibilityRole="button" accessibilityLabel={`Remove ${d.title}`} style={s.x}><Icon name="x" size={18} tint={color.text2} /></Pressable>
            </View>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}

function DueForm({ due, onClose }: { due?: Due; onClose: () => void }) {
  const store = useStore();
  const [draft, setDraft] = useState<DueDraft>(due
    ? { title: due.title, amount: due.amount, date: due.date, every: due.every, everyDays: due.everyDays, remindDays: due.remindDays }
    : { title: '', amount: null, date: store.today, every: 'month', everyDays: 28, remindDays: 3 });
  const set = (patch: Partial<DueDraft>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <Card style={{ gap: space.md }}>
      <Overline>{due ? 'Change' : 'New'}</Overline>
      <TextInput value={draft.title} onChangeText={(title) => set({ title })} placeholder="What is it? e.g. Rent" placeholderTextColor={color.text2} style={s.input} accessibilityLabel="Name" />
      {due || draft.title ? null : <Pills label="Idea" value={null} options={IDEAS.map((v) => ({ value: v, label: v }))} onChange={(title) => set({ title })} />}

      <Text style={s.label}>When is it next due?</Text>
      <DatePicker value={draft.date} today={store.today} onChange={(date) => set({ date })} />

      <Text style={s.label}>How often?</Text>
      <Pills label="How often" value={draft.every} options={DUE_EVERY} onChange={(every) => set({ every })} />
      {draft.every === 'days' ? <NumberField label="Every how many days" value={draft.everyDays} unit="days" min={2} max={365} onSave={(n) => set({ everyDays: n ?? 28 })} /> : null}

      <Text style={s.label}>Start reminding before</Text>
      <Pills label="Remind" value={draft.remindDays} options={AHEAD} onChange={(remindDays) => set({ remindDays })} />

      <NumberField label="Amount (optional)" value={draft.amount} unit="₹" min={1} max={10000000} onSave={(amount) => set({ amount })} />
      {store.modules.money ? <Text style={s.small}>Pressing Done adds the amount to Money, under Bills.</Text> : null}

      <Button label="Save" disabled={!draft.title.trim()} onPress={() => { void store.saveDue(draft, due?.id); onClose(); }} />
      <View style={s.line}>
        <View style={{ flex: 1 }}><Button kind="soft" label="Cancel" onPress={onClose} /></View>
        {due ? <View style={{ flex: 1 }}><Button kind="soft" label="Delete" icon="trash-2" onPress={() => { void store.removeDue(due.id); onClose(); }} /></View> : null}
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  content: { padding: space.lg, paddingTop: space.md, paddingBottom: 40, gap: space.md, maxWidth: 720, width: '100%', alignSelf: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  body: { fontSize: font.body, color: color.text },
  strong: { fontSize: font.body, fontWeight: '600', color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  late: { color: '#7A5410', fontWeight: '600' },
  warn: { fontSize: font.small, color: '#7A5410' },
  label: { fontSize: font.small, color: color.text2 },
  x: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { fontSize: font.body, color: color.text, backgroundColor: color.muted, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44 },
});
