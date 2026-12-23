import { describe, expect, it } from 'vitest';
import { localDay } from './dates';
import { isSyncedSetting } from './sync';
import {
  allTrips, commuteLeave, compareModes, estimateKey, leaveReminder, mapsUrl, mergeTravelSettings, nextBus, parseTimes,
  travelStops, travelTotals, tripKey, usualTime, type TravelPlan, type Trip,
} from './travel';
import { isHot, needsWeather, rainSoon, readForecast, readPlace } from './weather';

/** A trip on a December day, leaving at a local time. */
const trip = (day: number, hour: number, minutes: number, o: Partial<Trip> = {}): Trip => {
  const left = new Date(2026, 11, day, hour, 0);
  return { id: `t${day}-${hour}`, from: 'home', to: 'office', mode: 'motorbike', leftAt: left.toISOString(), arrivedAt: new Date(left.getTime() + minutes * 60_000).toISOString(), km: 8, ...o };
};
const none = mergeTravelSettings(null);
const usualTrips = [trip(14, 9, 30), trip(15, 9, 34), trip(16, 9, 36), trip(17, 9, 40), trip(18, 9, 55)];

describe('travel', () => {
  it('takes the middle trip, and the longest of 8 in 10 for leaving', () => {
    expect(usualTime(usualTrips, none, 'home', 'office', 'motorbike', 8 * 60 + 30)).toEqual({ typical: 36, slow: 40, count: 5, from: 'trips' });
  });

  it('uses your estimate until there are three trips', () => {
    const s = mergeTravelSettings({ estimates: { [estimateKey('home', 'office', 'motorbike')]: 25 } });
    expect(usualTime(usualTrips.slice(0, 2), s, 'home', 'office', 'motorbike', null)).toEqual({ typical: 25, slow: 25, count: 2, from: 'estimate' });
    expect(usualTime(usualTrips.slice(0, 2), none, 'home', 'office', 'motorbike', null)).toBeNull();
  });

  it('prefers trips at the same time of day once there are three', () => {
    const night = [trip(19, 22, 15), trip(20, 22, 15), trip(21, 22, 15)];
    expect(usualTime([...usualTrips, ...night], none, 'home', 'office', 'motorbike', 9 * 60)?.typical).toBe(36);
    expect(usualTime([...usualTrips, ...night], none, 'home', 'office', 'motorbike', 22 * 60)?.typical).toBe(15);
  });

  it('works out when to leave for the office', () => {
    // 09:30 less a slow 40 and 10 spare.
    expect(commuteLeave(usualTrips, none, '09:30')?.at).toBe(8 * 60 + 40);
    expect(commuteLeave([], none, '09:30')).toBeNull();
  });

  const plan = (o: Partial<TravelPlan> = {}): TravelPlan => ({ settings: mergeTravelSettings({ remind: true }), trips: usualTrips, arriveBy: '09:30', officeDays: [1, 2, 3, 4, 5], log: {}, goingOn: null, ...o });

  it('reminds only on an office day before you set off', () => {
    const day = '2026-12-23';
    expect(leaveReminder(day, plan(), [], (iso) => localDay(new Date(iso)))).toMatchObject({ key: 'leave:2026-12-23', time: '08:40' });
    const off = (p: TravelPlan, leave: string[] = [], d = day) => leaveReminder(d, p, leave, (iso) => localDay(new Date(iso)));
    expect(off(plan(), [day])).toBeNull();
    expect(off(plan(), [], '2026-12-26')).toBeNull(); // Saturday
    expect(off(plan({ log: { [day]: { type: 'wfh', in: null, out: null, breakMin: 0, start: null, end: null } } }))).toBeNull();
    expect(off(plan({ log: { [day]: { type: 'office', in: '08:00', out: null, breakMin: 0, start: null, end: null } } }))).toBeNull();
    expect(off(plan({ goingOn: day }))).toBeNull();
    expect(off(plan({ trips: [...usualTrips, trip(23, 8, 30)] }))).toBeNull();
    expect(off(plan({ settings: none }))).toBeNull();
  });

  it('compares the ways you go and totals a day', () => {
    const trips = [...usualTrips, trip(21, 9, 70, { mode: 'bus', km: null }), trip(21, 18, 20, { from: 'office', to: 'home' })];
    const s = mergeTravelSettings({ estimates: { [estimateKey('home', 'office', 'car')]: 20 } });
    expect(compareModes(trips, s, 'home', 'office', null).map((r) => [r.mode, r.usual?.typical ?? null])).toEqual([['car', 20], ['motorbike', 36], ['bus', null]]);
    expect(travelTotals(trips.slice(-2))).toMatchObject({ minutes: 90, km: 8 });
  });

  it('reads saved trips and leaves out removed ones', () => {
    const settings = { [tripKey('2026-12-14', 'a-1')]: { from: 'home', to: 'office', mode: 'bus', leftAt: '2026-12-14T03:00:00.000Z', arrivedAt: '2026-12-14T04:00:00.000Z', km: null }, [tripKey('2026-12-14', 'b')]: { gone: true }, 'trip.active': {} };
    expect(allTrips(settings).map((t) => t.id)).toEqual(['a-1']);
    expect(isSyncedSetting(tripKey('2026-12-14', 'a-1'))).toBe(true);
    expect(isSyncedSetting('travel.settings')).toBe(true);
    expect(isSyncedSetting('trip.active')).toBe(false);
    expect(isSyncedSetting('weather.cache')).toBe(false);
  });

  it('tidies bus times and finds the next one', () => {
    const times = parseTimes('9:05, 8.10 and 08:40, 25:00');
    expect(times).toEqual(['08:10', '08:40', '09:05']);
    expect(nextBus(times, 8 * 60 + 15)).toBe('08:40');
    expect(nextBus(times, 10 * 60)).toBeNull();
  });

  it('always offers Home and Office, and links to Maps when there is an address', () => {
    expect(travelStops([{ id: 'g', kind: 'other', name: 'Gym', address: '' }]).map((s) => s.name)).toEqual(['Home', 'Office', 'Gym']);
    expect(mapsUrl('', 'MG Road', 'motorbike')).toBe('https://www.google.com/maps/dir/?api=1&destination=MG%20Road&travelmode=two-wheeler');
    expect(mapsUrl('x', ' ', 'car')).toBeNull();
  });
});

describe('weather', () => {
  const now = new Date(2026, 11, 23, 8, 15);
  const rain = Array.from({ length: 24 }, (_, h) => (h === 10 ? 80 : 10));
  const w = readForecast({ current: { temperature_2m: 30.6 }, daily: { temperature_2m_max: [35.4] }, hourly: { precipitation_probability: rain } }, 'Pune', now);

  it('reads the forecast and knows a hot day and coming rain', () => {
    expect(w).toMatchObject({ temp: 31, maxTemp: 35, day: '2026-12-23' });
    expect(isHot(w, '2026-12-23')).toBe(true);
    expect(isHot(w, '2026-12-24')).toBe(false);
    expect(rainSoon(w, now)).toBe(80);
    expect(rainSoon(w, new Date(2026, 11, 23, 12, 0))).toBeNull();
    expect(readForecast({}, 'Pune', now)).toBeNull();
    expect(readPlace({ results: [{ latitude: 1, longitude: 2 }] })).toEqual({ lat: 1, lon: 2 });
    expect(readPlace({})).toBeNull();
  });

  it('asks again after three hours, a new day or a new town', () => {
    expect(needsWeather(w, 'Pune', now)).toBe(false);
    expect(needsWeather(w, 'Goa', now)).toBe(true);
    expect(needsWeather(w, 'Pune', new Date(2026, 11, 23, 11, 30))).toBe(true);
    expect(needsWeather(null, 'Pune', now)).toBe(true);
  });
});
