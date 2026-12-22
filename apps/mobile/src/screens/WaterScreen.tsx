import { CUP_CHOICES, clockLabel, volumeLabel, type NotificationSettings } from '@reset/core';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TextInput, View, Pressable } from 'react-native';
import { BackButton, Button, Card, Icon, Overline, Pills, ScreenTitle } from '../components/ui';
import { TimeStepper } from '../components/TimeStepper';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

/** A whole number typed by hand, saved when it is sensible. Empty clears it. */
function NumberField({ label, value, unit, min, max, onSave }: { label: string; value: number | null; unit: string; min: number; max: number; onSave: (n: number | null) => void }) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (value === null ? '' : String(value));
  const n = Number(shown);
  const bad = shown.trim() !== '' && !(n >= min && n <= max);
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.small}>{label}</Text>
      <View style={s.fieldRow}>
        <TextInput
          value={shown} keyboardType="number-pad" accessibilityLabel={label} style={s.field} placeholder="Not set" placeholderTextColor={color.text2}
          onChangeText={(v) => {
            const clean = v.replace(/[^0-9]/g, '');
            setText(clean);
            const num = Number(clean);
            if (!clean) onSave(null);
            else if (num >= min && num <= max) onSave(num);
          }}
          onBlur={() => setText(null)}
        />
        <Text style={s.small}>{unit}</Text>
      </View>
      {bad ? <Text style={s.small}>Between {min} and {max}.</Text> : null}
    </View>
  );
}

export function WaterScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const w = store.waterSettings;
  const n = store.notifSettings;
  const target = store.waterTarget;
  const done = Math.min(1, store.waterMl / target.ml);
  const hot = w.hotDay === store.today;
  const set = (p: Partial<NotificationSettings>) => store.setNotifSettings(p);

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <BackButton onPress={onBack} />
      <ScreenTitle overline="Health" title="Water" />

      <Card>
        <Text style={s.big} accessibilityLiveRegion="polite">{volumeLabel(store.waterMl)} <Text style={s.of}>of {volumeLabel(target.ml)}</Text></Text>
        <View style={s.bar}><View style={[s.fill, { width: `${done * 100}%` }]} /></View>
        {store.waterMl >= target.ml ? <Text style={s.ok}>Target reached. Reminders stop for today.</Text> : null}
        <Button icon="plus" label={`Add ${volumeLabel(w.cupMl)}`} onPress={() => store.addWater()} />
        <View style={s.cups}>
          {CUP_CHOICES.filter((c) => c !== w.cupMl).map((c) => (
            <Pressable key={c} onPress={() => store.addWater(c)} accessibilityRole="button" accessibilityLabel={`Add ${c} ml`} style={s.cup}>
              <Text style={s.cupText}>+{c}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      {store.drinks.length ? (
        <Card style={{ gap: space.xs }}>
          <Overline>Today</Overline>
          {[...store.drinks].reverse().map((d) => (
            <View key={d.id} style={s.drink}>
              <Text style={s.body}>{volumeLabel(d.ml)}</Text>
              <Text style={[s.small, { flex: 1 }]}>{d.id === 'earlier' ? 'Counted as glasses earlier' : clockLabel(d.at)}</Text>
              <Pressable onPress={() => store.removeDrink(d.id)} accessibilityRole="button" accessibilityLabel={`Remove ${volumeLabel(d.ml)}`} style={s.remove}><Icon name="x" size={18} tint={color.text2} /></Pressable>
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <Overline>Your target</Overline>
        {target.lines.map((l) => (
          <View key={l.label} style={s.rowBetween}><Text style={[s.small, { flex: 1 }]}>{l.label}</Text><Text style={s.body}>{volumeLabel(l.ml)}</Text></View>
        ))}
        {target.limited ? <Text style={s.small}>Kept between 1.5 L and 4 L.</Text> : null}
        <NumberField label="Weight" unit="kg" min={25} max={250} value={w.weightKg} onSave={(v) => store.setWaterSettings({ weightKg: v })} />
        <Text style={s.small}>Exercise or brisk walking on a usual day</Text>
        <Pills label="Exercise minutes" value={w.exerciseMin} onChange={(v) => store.setWaterSettings({ exerciseMin: v })} options={[0, 30, 60, 90].map((m) => ({ value: m, label: m ? `${m} min` : 'None' }))} />
        <View style={s.rowBetween}>
          <Text style={[s.body, { flex: 1 }]}>Today is 35 °C or hotter</Text>
          <Switch value={hot} onValueChange={(v) => store.setWaterSettings({ hotDay: v ? store.today : null })} trackColor={{ true: color.accent }} accessibilityLabel="Hot day" />
        </View>
        <NumberField label="Or set your own target" unit="ml" min={500} max={6000} value={w.ownTargetMl} onSave={(v) => store.setWaterSettings({ ownTargetMl: v })} />
        <Text style={s.small}>These are starting rules of thumb, not an official standard. With a kidney or heart condition, use the amount your doctor gives.</Text>
      </Card>

      <Card>
        <Overline>Your usual cup</Overline>
        <Pills label="Cup size" value={w.cupMl} onChange={(v) => store.setWaterSettings({ cupMl: v })} options={CUP_CHOICES.map((c) => ({ value: c as number, label: `${c} ml` }))} />
        <NumberField label="Another size, such as your bottle" unit="ml" min={50} max={2000} value={w.cupMl} onSave={(v) => { if (v) void store.setWaterSettings({ cupMl: v }); }} />
      </Card>

      <Card>
        <View style={s.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Water reminders</Text>
            <Text style={s.small}>Confirm, snooze or skip. Only confirmed drinks count</Text>
          </View>
          <Switch value={n.water} onValueChange={(v) => set({ water: v })} disabled={!n.enabled} trackColor={{ true: color.accent }} accessibilityLabel="Water reminders" />
        </View>
        {!n.enabled ? <Text style={s.small}>Notifications are off. Turn them on in Settings, then Notifications.</Text> : null}
        {n.water && n.enabled ? (
          <>
            <Text style={s.small}>Remind me</Text>
            <Pills label="Remind me" value={n.waterEveryHours} onChange={(v) => set({ waterEveryHours: v })} options={[{ value: 0, label: 'Spread out' }, { value: 1, label: 'Every 1 h' }, { value: 2, label: '2 h' }, { value: 3, label: '3 h' }]} />
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <TimeStepper label="First" value={n.waterFrom} onChange={(v) => { if (v <= n.waterTo) void set({ waterFrom: v }); }} />
              <TimeStepper label="Last" value={n.waterTo} onChange={(v) => { if (v >= n.waterFrom) void set({ waterTo: v }); }} />
            </View>
          </>
        ) : null}
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  big: { fontSize: 32, fontWeight: '700', color: color.text },
  of: { fontSize: font.body, fontWeight: '500', color: color.text2 },
  bar: { height: 8, borderRadius: 4, backgroundColor: color.muted, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: color.ok },
  ok: { color: color.ok, fontSize: font.small, fontWeight: '600' },
  cups: { flexDirection: 'row', gap: space.sm },
  cup: { flex: 1, minHeight: 44, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  cupText: { fontSize: 14, fontWeight: '600', color: color.text },
  drink: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  field: { flex: 1, fontSize: font.body, color: color.text, backgroundColor: color.muted, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44 },
});
