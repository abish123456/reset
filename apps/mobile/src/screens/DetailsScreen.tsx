import { WEEKLY_GOALS, daysLabel, placeName, toggleGoal, type Place, type PlaceKind } from '@reset/core';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { TimePicker } from '../components/TimeStepper';
import { BackButton, Button, Card, Icon, NumberField, Overline, Pills, ScreenTitle } from '../components/ui';
import { openLink } from '../data/openLink';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']] as const;
const KINDS: Array<{ value: PlaceKind; label: string }> = [{ value: 'home', label: 'Home' }, { value: 'office', label: 'Office' }, { value: 'other', label: 'Other' }];

const openMap = (address: string) => {
  const q = encodeURIComponent(address);
  openLink(Platform.OS === 'android' ? `geo:0,0?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`);
};

/** Everything about the person that more than one part of the app reads, entered once. */
export function DetailsScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const d = store.details;
  const w = store.waterSettings;
  const sl = store.sleepSettings;
  const [town, setTown] = useState(d.town);
  const [name, setName] = useState(d.name);
  const [editing, setEditing] = useState<{ id?: string; kind: PlaceKind; name: string; address: string } | null>(null);
  const has = (kind: PlaceKind) => store.places.some((p) => p.kind === kind);
  const addPlace = () => setEditing({ kind: !has('home') ? 'home' : !has('office') ? 'office' : 'other', name: '', address: '' });
  const savePlace = async () => {
    if (!editing) return;
    await store.savePlace({ ...editing, name: editing.name.trim(), address: editing.address.trim() });
    setEditing(null);
  };

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <BackButton onPress={onBack} />
      <ScreenTitle overline="Entered once, used everywhere" title="My details" />

      <Card>
        <Overline>About you</Overline>
        <Text style={s.small}>Name</Text>
        <TextInput value={name} onChangeText={(v) => { setName(v); void store.setDetails({ name: v.trim() }); }} placeholder="What to call you" placeholderTextColor={color.text2} style={s.field} accessibilityLabel="Name" />
        <NumberField label="Weight" unit="kg" min={25} max={250} value={w.weightKg} onSave={(v) => store.setWaterSettings({ weightKg: v })} />
        <NumberField label="Height" unit="cm" min={100} max={250} value={d.heightCm} onSave={(v) => store.setDetails({ heightCm: v })} />
        <Text style={s.small}>Town</Text>
        <TextInput value={town} onChangeText={(v) => { setTown(v); void store.setDetails({ town: v.trim() }); }} placeholder="Where you live" placeholderTextColor={color.text2} style={s.field} accessibilityLabel="Town" />
        <Text style={s.small}>Weight sets your water target, height gives walking distance, and your town is used for the weather. Only the town name is sent to get it.</Text>
      </Card>

      <Card>
        <Overline>Work week</Overline>
        <Text style={s.small}>Office days: {daysLabel(d.officeDays)}</Text>
        <View style={s.days}>
          {DAYS.map(([n, name]) => {
            const on = d.officeDays.includes(n);
            return (
              <Pressable key={n} onPress={() => store.setDetails({ officeDays: on ? d.officeDays.filter((x) => x !== n) : [...d.officeDays, n].sort() })} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Office day ${name}`} style={[s.day, on && s.dayOn]}>
                <Text style={[s.dayText, on && { color: '#fff' }]}>{name}</Text>
              </Pressable>
            );
          })}
        </View>
        {d.officeStart && d.officeEnd ? (
          <>
            <TimePicker label="Office starts" value={d.officeStart} onChange={(v) => store.setDetails({ officeStart: v })} />
            <TimePicker label="Office ends" value={d.officeEnd} onChange={(v) => store.setDetails({ officeEnd: v })} />
            <Button kind="soft" label="Clear office hours" onPress={() => store.setDetails({ officeStart: null, officeEnd: null })} />
          </>
        ) : <Button kind="soft" icon="clock" label="Set office hours" onPress={() => store.setDetails({ officeStart: '09:30', officeEnd: '18:30' })} />}
        <TimePicker label="Wake on office days" value={sl.wakeTime} onChange={(v) => store.setSleepSettings({ wakeTime: v })} />
        <TimePicker label="Wake on days off and leave days" value={sl.freeWakeTime} onChange={(v) => store.setSleepSettings({ freeWakeTime: v })} />
      </Card>

      <Card style={{ gap: space.sm }}>
        <Overline>Places</Overline>
        {store.places.map((p: Place) => (
          <View key={p.id} style={s.place}>
            <Pressable onPress={() => setEditing(p)} accessibilityRole="button" accessibilityLabel={`Change ${placeName(p)}`} style={{ flex: 1 }}>
              <Text style={s.body}>{placeName(p)}</Text>
              <Text style={s.small}>{p.address || 'No address yet'}</Text>
            </Pressable>
            {p.address ? <Pressable onPress={() => openMap(p.address)} accessibilityRole="button" accessibilityLabel={`Open ${placeName(p)} in maps`} style={s.iconBtn}><Icon name="map-pin" size={18} /></Pressable> : null}
          </View>
        ))}
        {editing ? (
          <View style={{ gap: space.sm }}>
            <Pills label="Kind of place" value={editing.kind} onChange={(kind) => setEditing({ ...editing, kind })} options={KINDS} />
            <TextInput value={editing.name} onChangeText={(name) => setEditing({ ...editing, name })} placeholder="Name, if you like" placeholderTextColor={color.text2} style={s.field} accessibilityLabel="Place name" />
            <TextInput value={editing.address} onChangeText={(address) => setEditing({ ...editing, address })} placeholder="Address or area" placeholderTextColor={color.text2} style={s.field} accessibilityLabel="Address" />
            <Button label="Save place" onPress={savePlace} />
            <Button kind="soft" label="Cancel" onPress={() => setEditing(null)} />
            {editing.id ? <Button kind="soft" icon="trash-2" label="Delete place" onPress={async () => { await store.removePlace(editing.id!); setEditing(null); }} /> : null}
          </View>
        ) : <Button kind="soft" icon="plus" label="Add a place" onPress={addPlace} />}
        <Text style={s.small}>Names and addresses. Travel uses them to open a route in Google Maps; your location is not used.</Text>
      </Card>

      <Card>
        <Overline>Your goals</Overline>
        <Text style={s.small}>Up to three.</Text>
        <View style={s.chips}>
          {WEEKLY_GOALS.map((g) => {
            const on = store.profileGoals.includes(g);
            return (
              <Pressable key={g} onPress={() => store.setProfileGoals(toggleGoal(store.profileGoals, g))} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={g} style={[s.goal, on && s.dayOn]}>
                <Text style={[s.dayText, on && { color: '#fff' }]}>{g}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  field: { fontSize: font.body, color: color.text, backgroundColor: color.muted, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44 },
  days: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, minHeight: 44, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: color.accent },
  dayText: { fontSize: 13, fontWeight: '600', color: color.text },
  place: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  goal: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: color.muted },
});
