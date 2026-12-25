import {
  TRAVEL_MODES, addDays, clockLabel, commuteLeave, compareModes, distanceLabel, estimateKey, fromMinutes, localDay, mapsUrl,
  minuteOfDay, modeLabel, nextBus, parseTimes, rainSoon, routeKey, travelStops, travelTotals, tripMin, usualTime,
  type TravelMode, type Trip,
} from '@reset/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Noticed } from '../components/Noticed';
import { BackButton, Button, Card, Icon, NumberField, Overline, Pills, ScreenTitle } from '../components/ui';
import { openLink } from '../data/openLink';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const modes = TRAVEL_MODES.map(([value, label]) => ({ value, label }));

export function TravelScreen({ onBack, onDetails }: { onBack: () => void; onDetails: () => void }) {
  const store = useStore();
  const now = new Date();
  const stops = travelStops(store.places);
  const stop = (id: string) => stops.find((s) => s.id === id);
  const name = (id: string) => stop(id)?.name ?? 'A removed place';
  const todays = store.trips.filter((t) => localDay(new Date(t.leftAt)) === store.today);
  const weekAgo = addDays(store.today, -6);
  const week = store.trips.filter((t) => localDay(new Date(t.leftAt)) >= weekAgo);
  // Start where you last arrived; otherwise from home in the morning and from the office later.
  const last = todays.at(-1)?.to;
  const usualFrom = last && stop(last) ? last : now.getHours() < 14 ? 'home' : 'office';

  const [pickedFrom, setFrom] = useState<string | null>(null);
  const [pickedTo, setTo] = useState<string | null>(null);
  const [pickedMode, setMode] = useState<TravelMode | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [atOffice, setAtOffice] = useState(false);

  const going = store.trip;
  const from = going?.from ?? (pickedFrom && stop(pickedFrom) ? pickedFrom : usualFrom);
  const wanted = pickedTo && stop(pickedTo) ? pickedTo : from === 'office' ? 'home' : 'office';
  const to = going?.to ?? (wanted !== from ? wanted : stops.find((s) => s.id !== from)!.id);
  const mode = going?.mode ?? pickedMode ?? store.travel.commuteMode;
  const route = routeKey(from, to);
  const usual = usualTime(store.trips, store.travel, from, to, mode, minuteOfDay(now));
  const ways = compareModes(store.trips, store.travel, from, to, minuteOfDay(now));
  const maps = mapsUrl(stop(from)?.address ?? '', stop(to)?.address ?? '', mode);
  const goingMin = going ? Math.max(0, Math.floor((Date.now() - Date.parse(going.leftAt)) / 60_000)) : 0;
  const rain = rainSoon(store.weather, now);
  const buses = store.travel.buses[route] ?? [];
  const bus = nextBus(buses, minuteOfDay(now));
  const officeStart = store.details.officeStart;
  const leave = officeStart ? commuteLeave(store.trips, store.travel, officeStart) : null;
  const totals = travelTotals(week);
  const todayTotals = travelTotals(todays);

  const arrive = async () => {
    const done = await store.arrive();
    setFrom(null); setTo(null); setMode(null);
    setNote(done ? `${name(done.to)} in ${tripMin(done)} min.` : 'That was under a minute or over ten hours, so it was not kept.');
    setAtOffice(!!done && done.to === 'office' && !store.officeLog[store.today]?.in);
  };

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <BackButton onPress={onBack} />
      <ScreenTitle overline="Day" title="Travel" />

      <Noticed />

      <Card>
        {going ? (
          <>
            <Text style={s.big} accessibilityLiveRegion="polite">{name(from)} to {name(to)}</Text>
            <Text style={s.body}>{modeLabel(mode)} · left {clockLabel(going.leftAt)} · {goingMin} min so far</Text>
            {usual ? <Text style={s.small}>Usually {usual.typical} min, so about {fromMinutes((minuteOfDay(new Date(going.leftAt)) + usual.typical) % 1440)}.</Text> : null}
            <Button icon="check" label="Arrived" onPress={() => void arrive()} />
            <Button kind="soft" label="Cancel this trip" onPress={() => void store.cancelTrip()} />
          </>
        ) : (
          <>
            <Text style={s.label}>From</Text>
            <Pills label="From" value={from} onChange={(v) => { setFrom(v); setNote(null); }} options={stops.map((p) => ({ value: p.id, label: p.name }))} />
            <Text style={s.label}>To</Text>
            <Pills label="To" value={to} onChange={(v) => { setTo(v); setNote(null); }} options={stops.filter((p) => p.id !== from).map((p) => ({ value: p.id, label: p.name }))} />
            <Text style={s.label}>By</Text>
            <Pills label="By" value={mode} onChange={setMode} options={modes} />
            <Text style={s.small}>
              {usual
                ? usual.from === 'trips'
                  ? `Usually ${usual.typical} min, ${usual.slow} on a slow day.`
                  : `About ${usual.typical} min, by your estimate. Three trips and your own times take over.`
                : 'No time known yet for this route. Tap Leaving and Arrived, or type an estimate below.'}
            </Text>
            <Button icon="navigation" label="Leaving" onPress={() => { setNote(null); setAtOffice(false); void store.startTrip(from, to, mode); }} />
          </>
        )}
        {note ? <Text style={s.small} accessibilityLiveRegion="polite">{note}</Text> : null}
        {atOffice ? <Button kind="soft" icon="briefcase" label="Mark me in at the office" onPress={() => { setAtOffice(false); void store.clockIn(); }} /> : null}
        {rain !== null ? <Text style={s.warn}>Rain likely ({rain}%) in the next few hours. Weather by Open-Meteo.</Text> : null}
        {maps ? <Button kind="soft" icon="map" label="Live traffic in Google Maps" onPress={() => openLink(maps)} /> : (
          <Text style={s.small}>Add an address for {name(to)} under Your details to open the route in Google Maps.</Text>
        )}
      </Card>

      {!going && mode === 'bus' ? (
        <Card>
          <Overline>Buses from your stop</Overline>
          <BusTimes key={route} times={buses} onSave={(times) => store.setTravel({ buses: { ...store.travel.buses, [route]: times } })} />
          {buses.length ? <Text style={s.body}>{bus ? `Next bus at ${bus}.` : 'No more buses today.'}</Text> : null}
        </Card>
      ) : null}

      {!going ? (
        <Card>
          <Overline>This route</Overline>
          {ways.map((w) => (
            <View key={w.mode} style={s.row}>
              <Text style={[s.body, { flex: 1 }]}>{modeLabel(w.mode)}</Text>
              <Text style={s.small}>{w.count} {w.count === 1 ? 'trip' : 'trips'}</Text>
              <Text style={s.value}>{w.usual ? `${w.usual.typical} min` : '–'}</Text>
            </View>
          ))}
          {usual?.from !== 'trips' ? (
            <NumberField key={`e:${route}:${mode}`} label={`Your estimate by ${modeLabel(mode).toLowerCase()}`} unit="min" min={1} max={600} value={store.travel.estimates[estimateKey(from, to, mode)] ?? null}
              onSave={(v) => {
                const estimates = { ...store.travel.estimates };
                if (v === null) delete estimates[estimateKey(from, to, mode)];
                else estimates[estimateKey(from, to, mode)] = v;
                void store.setTravel({ estimates });
              }} />
          ) : null}
          <NumberField key={`d:${route}`} decimal label="Distance" unit="km" min={0.1} max={2000} value={store.travel.distances[route] ?? null}
            onSave={(v) => {
              const distances = { ...store.travel.distances };
              if (v === null) delete distances[route];
              else distances[route] = v;
              void store.setTravel({ distances });
            }} />
        </Card>
      ) : null}

      <Card>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Remind me to leave</Text>
            <Text style={s.small}>On office days, for the trip from {name('home')} to {name('office')}</Text>
          </View>
          <Switch value={store.travel.remind} onValueChange={(v) => void store.setTravel({ remind: v })} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="Remind me to leave" />
        </View>
        {!officeStart ? (
          <>
            <Text style={s.small}>Add your office start time to get a leave-by time.</Text>
            <Button kind="soft" label="Add office hours" onPress={onDetails} />
          </>
        ) : leave ? (
          <Text style={s.body}>Leave by {fromMinutes(leave.at)} to be in at {officeStart}.</Text>
        ) : (
          <Text style={s.small}>Once {name('home')} to {name('office')} by {modeLabel(store.travel.commuteMode).toLowerCase()} has three trips or an estimate, the leave-by time shows here.</Text>
        )}
        <Text style={s.label}>I usually go by</Text>
        <Pills label="I usually go by" value={store.travel.commuteMode} onChange={(v) => void store.setTravel({ commuteMode: v })} options={modes} />
        <NumberField label="Spare minutes" unit="min" min={0} max={120} value={store.travel.spareMin} onSave={(v) => void store.setTravel({ spareMin: v ?? 0 })} />
      </Card>

      {store.auto.available && !going ? <AutomaticTravel /> : null}

      <Card style={{ gap: space.sm }}>
        <Overline>Today</Overline>
        {todays.length ? [...todays].reverse().map((t) => <TripRow key={t.id} trip={t} name={name} onRemove={() => void store.removeTrip(t.id)} />) : <Text style={s.small}>No trips yet today.</Text>}
        {todays.length ? <Text style={s.small}>{todayTotals.minutes} min travelling{todayTotals.km ? ` · ${distanceLabel(todayTotals.km * 1000)}` : ''}</Text> : null}
      </Card>

      {totals.byMode.length ? (
        <Card style={{ gap: space.sm }}>
          <Overline>Last 7 days</Overline>
          {totals.byMode.map((m) => (
            <View key={m.mode} style={s.row}>
              <Text style={[s.body, { flex: 1 }]}>{modeLabel(m.mode)}</Text>
              <Text style={s.small}>{m.trips} {m.trips === 1 ? 'trip' : 'trips'}{m.km ? ` · ${m.km} km` : ''}</Text>
              <Text style={s.value}>{m.minutes} min</Text>
            </View>
          ))}
          <Text style={s.small}>{totals.minutes} min in all</Text>
        </Card>
      ) : null}
    </ScrollView>
  );
}

/** Switches for noticing trips and measuring them, and where each place is. */
function AutomaticTravel() {
  const store = useStore();
  const { auto } = store;
  const [message, setMessage] = useState<string | null>(null);
  const stops = travelStops(store.places);
  const saved = stops.filter((p) => auto.spots[p.id]).length;

  const toggle = async (on: boolean) => {
    setMessage(null);
    if (!on) return auto.turnOff();
    if (!(await auto.turnOn())) setMessage('Not switched on. Location needs to be set to "Allow all the time" for this app.');
  };
  const here = async (id: string, name: string) => {
    setMessage('Finding where you are…');
    const result = await auto.setSpotHere(id);
    setMessage(result === 'saved' ? `${name} saved.`
      : result === 'no-location' ? 'Could not get your location. Check that location is on and allowed.'
      : `${name} saved, but the phone is not watching it yet.`);
  };

  return (
    <>
      <Card style={{ gap: space.sm }}>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Notice my trips</Text>
            <Text style={s.small}>Your phone notices when you leave or reach a saved place, and asks you to save the trip.</Text>
          </View>
          <Switch value={auto.on} onValueChange={(v) => void toggle(v)} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="Notice my trips" />
        </View>
        <Text style={s.small}>Uses location in the background, which takes some battery. Where your places are stays on this phone.</Text>
        {auto.on ? (
          <>
            {stops.map((p) => (
              <View key={p.id} style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.body}>{p.name}</Text>
                  <Text style={s.small}>{auto.spots[p.id] ? 'Position saved' : 'No position yet'}</Text>
                </View>
                <Pressable onPress={() => void here(p.id, p.name)} accessibilityRole="button" accessibilityLabel={`I am at ${p.name} now`} style={s.here}>
                  <Text style={s.hereText}>{auto.spots[p.id] ? 'Update' : "I'm here now"}</Text>
                </Pressable>
                {auto.spots[p.id] ? (
                  <Pressable onPress={() => void auto.removeSpot(p.id)} accessibilityRole="button" accessibilityLabel={`Forget where ${p.name} is`} style={s.remove}><Icon name="x" size={18} tint={color.text2} /></Pressable>
                ) : null}
              </View>
            ))}
            {saved < 2 ? <Text style={s.small}>Save at least two places, each while you are there.</Text> : null}
          </>
        ) : null}
        {auto.blocked ? <Text style={s.body}>Trips cannot be noticed yet. In your phone's location settings, turn on "Location Accuracy".</Text> : null}
        {message ? <Text style={s.small} accessibilityLiveRegion="polite">{message}</Text> : null}
      </Card>

      <Card>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Measure distance</Text>
            <Text style={s.small}>From Leaving to Arrived, your route is followed to count the kilometres. A notification shows while it does.</Text>
          </View>
          <Switch value={auto.measure} onValueChange={(v) => void auto.setMeasure(v)} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="Measure distance" />
        </View>
      </Card>
    </>
  );
}

function TripRow({ trip, name, onRemove }: { trip: Trip; name: (id: string) => string; onRemove: () => void }) {
  return (
    <View style={s.row}>
      <View style={{ flex: 1 }}>
        <Text style={s.body}>{name(trip.from)} to {name(trip.to)}</Text>
        <Text style={s.small}>{clockLabel(trip.leftAt)} to {clockLabel(trip.arrivedAt)} · {modeLabel(trip.mode)} · {tripMin(trip)} min</Text>
      </View>
      <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove trip to ${name(trip.to)} at ${clockLabel(trip.leftAt)}`} style={s.remove}><Icon name="x" size={18} tint={color.text2} /></Pressable>
    </View>
  );
}

function BusTimes({ times, onSave }: { times: string[]; onSave: (times: string[]) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <TextInput
      value={text ?? times.join(', ')} accessibilityLabel="Bus times" placeholder="For example 8:10, 8:40, 9:05" placeholderTextColor={color.text2} style={s.field}
      onChangeText={(v) => { setText(v); onSave(parseTimes(v)); }}
      onBlur={() => setText(null)}
    />
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.md, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  big: { fontSize: 22, fontWeight: '700', color: color.text },
  label: { fontSize: font.small, color: color.text2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { fontSize: font.body, color: color.text },
  value: { fontSize: font.body, color: color.text, fontWeight: '600', minWidth: 64, textAlign: 'right' },
  small: { fontSize: font.small, color: color.text2 },
  warn: { fontSize: font.small, color: '#7A5410', backgroundColor: color.warnSoft, borderRadius: radius.md, padding: space.md },
  here: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: color.muted },
  hereText: { fontSize: font.small, fontWeight: '600', color: color.text },
  field: { fontSize: font.body, color: color.text, backgroundColor: color.muted, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44 },
});
