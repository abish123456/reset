import { TRAVEL_MODES, clockLabel, modeLabel, travelStops, tripMin, type TravelMode, type TripSuggestion } from '@reset/core';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useStore } from '../data/store';
import { color, font, space } from '../theme';
import { Button, Card, Overline, Pills } from './ui';

const modes = TRAVEL_MODES.map(([value, label]) => ({ value, label }));

/** What the phone noticed, waiting for a yes or no. Draws nothing when there is nothing. */
export function Noticed() {
  const store = useStore();
  const { auto } = store;
  const trip = auto.suggestions.at(-1);
  const arrivedAt = store.modules.office && !store.officeLog[store.today]?.in ? auto.officeArrivedAt : null;
  if (!trip && arrivedAt === null) return null;
  return (
    <>
      {trip ? <NoticedTrip key={trip.key} trip={trip} /> : null}
      {arrivedAt !== null ? (
        <Card style={{ gap: space.sm }}>
          <Overline>Noticed</Overline>
          <Text style={s.body}>You reached the office at {clockLabel(new Date(arrivedAt).toISOString())}.</Text>
          <Button icon="briefcase" label="Mark me in" onPress={() => void store.markNoticedArrival()} />
          <Button kind="soft" label="Not now" onPress={() => void auto.dismiss(`in:${store.today}`)} />
        </Card>
      ) : null}
    </>
  );
}

function NoticedTrip({ trip }: { trip: TripSuggestion }) {
  const store = useStore();
  const stops = travelStops(store.places);
  const name = (id: string) => stops.find((p) => p.id === id)?.name ?? 'A removed place';
  const [mode, setMode] = useState<TravelMode>(store.travel.commuteMode);
  return (
    <Card style={{ gap: space.sm }}>
      <Overline>Trip noticed</Overline>
      <View>
        <Text style={s.strong}>{name(trip.from)} to {name(trip.to)}</Text>
        <Text style={s.small}>{clockLabel(trip.leftAt)} to {clockLabel(trip.arrivedAt)} · {tripMin(trip)} min</Text>
      </View>
      <Pills label="How did you go" value={mode} onChange={setMode} options={modes} />
      <Button icon="check" label={`Save trip by ${modeLabel(mode).toLowerCase()}`} onPress={() => void store.saveNoticedTrip(trip, mode)} />
      <Button kind="soft" label="Not a trip" onPress={() => void store.auto.dismiss(trip.key)} />
    </Card>
  );
}

const s = StyleSheet.create({
  strong: { fontSize: font.body, fontWeight: '600', color: color.text },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
});
