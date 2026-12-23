import { distanceLabel, distanceM, durationLabel, sleptMin, stepGoal, stride, volumeLabel } from '@reset/core';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Icon, Overline, ScreenTitle } from '../components/ui';
import { useStore } from '../data/store';
import { useSleepNow } from '../data/useSleepNow';
import { color, font, radius, space } from '../theme';

export function HealthScreen({ onOpen, onDetails }: { onOpen: (place: 'water' | 'sleep' | 'walk') => void; onDetails: () => void }) {
  const store = useStore();
  const sleep = useSleepNow(() => onOpen('sleep'));
  const done = Math.min(1, store.waterMl / store.waterTarget.ml);
  const goal = stepGoal(store.walkSettings);
  const metres = distanceM(store.steps.steps, stride(store.walkSettings, store.details.heightCm).cm);
  const { water, walking, sleep: sleeping } = store.modules;
  const names = [water && 'water', walking && 'walking', sleeping && 'sleep'].filter(Boolean) as string[];
  const overline = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? 'Nothing switched on';
  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <ScreenTitle overline={overline.charAt(0).toUpperCase() + overline.slice(1)} title="Health" />

      {names.length ? null : <Card><Text style={s.small}>Turn on water, walking or sleep in Settings to see them here.</Text></Card>}

      {water ? (
        <Card>
          <Overline>Water</Overline>
          <Text style={s.big}>{volumeLabel(store.waterMl)} <Text style={s.of}>of {volumeLabel(store.waterTarget.ml)}</Text></Text>
          <View style={s.bar}><View style={[s.fill, { width: `${done * 100}%` }]} /></View>
          <Button icon="plus" label={`Add ${volumeLabel(store.waterSettings.cupMl)}`} onPress={() => store.addWater()} />
          <Button kind="soft" label="Target, cups and reminders" onPress={() => onOpen('water')} />
        </Card>
      ) : null}

      {walking ? (
        <Card>
          <Overline>Walking</Overline>
          <Text style={s.big}>{store.steps.steps.toLocaleString('en-IN')} <Text style={s.of}>of {goal.toLocaleString('en-IN')} steps</Text></Text>
          <View style={s.bar}><View style={[s.fill, { width: `${Math.min(1, store.steps.steps / goal) * 100}%` }]} /></View>
          <Text style={s.small}>About {distanceLabel(metres)}</Text>
          <Button icon={store.walkStartedAt ? 'square' : 'play'} label={store.walkStartedAt ? 'Stop walk' : 'Start walk'} onPress={() => void (store.walkStartedAt ? store.stopWalk() : store.startWalk())} />
          <Button kind="soft" label="Goal and walks" onPress={() => onOpen('walk')} />
        </Card>
      ) : null}

      {sleeping ? (
        <Card>
          <Overline>Sleep</Overline>
          <Text style={s.big}>{sleep.night ? durationLabel(sleptMin(sleep.night)) : 'No record'} <Text style={s.of}>last night</Text></Text>
          <Text style={s.small}>{store.inBedSince ? sleep.line : `${sleep.bedBy} for ${durationLabel(store.sleepSettings.goalMin)} of sleep.`}</Text>
          {sleep.action
            ? <Button icon={store.inBedSince ? 'sun' : 'moon'} label={sleep.action.label} onPress={sleep.action.run} />
            : <Button icon="moon" label="Going to bed" onPress={store.goToBed} />}
          <Button kind="soft" label="Nights and schedule" onPress={() => onOpen('sleep')} />
        </Card>
      ) : null}

      <Card>
        <Pressable onPress={onDetails} accessibilityRole="button" accessibilityLabel="My details" style={s.row}>
          <Icon name="user" size={20} />
          <View style={{ flex: 1 }}>
            <Text style={s.body}>My details</Text>
            <Text style={s.small}>Weight, height and wake times</Text>
          </View>
          <Icon name="chevron-right" size={20} tint={color.text2} />
        </Pressable>
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.xl, gap: space.md, paddingBottom: 32, maxWidth: 720, width: '100%', alignSelf: 'center' },
  big: { fontSize: 28, fontWeight: '700', color: color.text },
  of: { fontSize: font.body, fontWeight: '500', color: color.text2 },
  bar: { height: 8, borderRadius: radius.md, backgroundColor: color.muted, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: color.ok },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
});
