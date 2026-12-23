/**
 * Travel by tapping: "Leaving" and "Arrived" record a trip, and your own trips say how long a route
 * takes and when to leave. Nothing here uses location.
 * Each trip is stored as its own record, so two phones never overwrite each other.
 */
import { dayType, type OfficeDay } from './office';
import { placeName, sortPlaces, type Place } from './profile';
import { toMinutes } from './timeline';

export type TravelMode = 'walk' | 'bicycle' | 'motorbike' | 'car' | 'bus' | 'auto' | 'train' | 'other';

export const TRAVEL_MODES: ReadonlyArray<readonly [TravelMode, string]> = [
  ['walk', 'Walk'], ['bicycle', 'Bicycle'], ['motorbike', 'Motorbike'], ['car', 'Car'],
  ['bus', 'Bus'], ['auto', 'Auto or cab'], ['train', 'Train or metro'], ['other', 'Other'],
];

export const modeLabel = (mode: TravelMode) => TRAVEL_MODES.find(([m]) => m === mode)?.[1] ?? 'Other';

export interface Trip {
  id: string;
  /** "home", "office" or the id of another saved place. */
  from: string;
  to: string;
  mode: TravelMode;
  leftAt: string; // ISO
  arrivedAt: string; // ISO
  km: number | null;
}

/** A trip that has started and not arrived. Kept on this device only. */
export type ActiveTrip = Pick<Trip, 'from' | 'to' | 'mode' | 'leftAt'>;

/** Longer than this and "Arrived" was surely forgotten. */
export const MAX_TRIP_MIN = 600;

export interface TravelSettings {
  /** Minutes you typed for a route and mode, used until there are three trips. */
  estimates: Record<string, number>;
  /** Kilometres of a route. */
  distances: Record<string, number>;
  /** Your stop's bus times for a route, "HH:MM". */
  buses: Record<string, string[]>;
  /** Extra minutes on top of a slow trip. */
  spareMin: number;
  /** How you usually go to the office. */
  commuteMode: TravelMode;
  /** Ring when it is time to leave for the office. */
  remind: boolean;
}

export const DEFAULT_TRAVEL_SETTINGS: TravelSettings = { estimates: {}, distances: {}, buses: {}, spareMin: 10, commuteMode: 'motorbike', remind: false };

export const mergeTravelSettings = (saved: Partial<TravelSettings> | null | undefined): TravelSettings => ({ ...DEFAULT_TRAVEL_SETTINGS, ...(saved ?? {}) });

export const tripKey = (day: string, id: string) => `trip:${day}:${id}`;
export const routeKey = (from: string, to: string) => `${from}>${to}`;
export const estimateKey = (from: string, to: string, mode: TravelMode) => `${from}>${to}:${mode}`;

/** Every saved trip, oldest first. A removed trip is kept with no arrival. */
export function allTrips(settings: Record<string, unknown>): Trip[] {
  const out: Trip[] = [];
  for (const [key, value] of Object.entries(settings)) {
    if (!key.startsWith('trip:')) continue;
    const t = value as Partial<Trip> | null;
    if (t && t.from && t.to && t.mode && t.leftAt && t.arrivedAt) {
      out.push({ id: key.slice(key.lastIndexOf(':') + 1), from: t.from, to: t.to, mode: t.mode, leftAt: t.leftAt, arrivedAt: t.arrivedAt, km: t.km ?? null });
    }
  }
  return out.sort((a, b) => a.leftAt.localeCompare(b.leftAt) || a.id.localeCompare(b.id));
}

export const tripMin = (t: Pick<Trip, 'leftAt' | 'arrivedAt'>) => Math.max(1, Math.round((Date.parse(t.arrivedAt) - Date.parse(t.leftAt)) / 60_000));

export const minuteOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** Trips that left within this long of the hour asked about count as the same time of day. */
const SAME_TIME_MIN = 120;
const TRIPS_NEEDED = 3;

export interface Usual {
  /** The middle trip. */
  typical: number;
  /** The longest of 8 in 10, so leaving by this is rarely late. */
  slow: number;
  /** Trips on this route and mode. */
  count: number;
  from: 'trips' | 'estimate';
}

export function usualTime(trips: Trip[], s: TravelSettings, from: string, to: string, mode: TravelMode, atMin: number | null): Usual | null {
  const route = trips.filter((t) => t.from === from && t.to === to && t.mode === mode);
  const near = atMin === null ? [] : route.filter((t) => {
    const gap = Math.abs(minuteOfDay(new Date(t.leftAt)) - atMin);
    return Math.min(gap, 1440 - gap) <= SAME_TIME_MIN;
  });
  const pool = near.length >= TRIPS_NEEDED ? near : route;
  if (pool.length >= TRIPS_NEEDED) {
    const mins = pool.map(tripMin).sort((a, b) => a - b);
    const mid = Math.floor(mins.length / 2);
    const typical = mins.length % 2 ? mins[mid]! : Math.round((mins[mid - 1]! + mins[mid]!) / 2);
    return { typical, slow: mins[Math.ceil(mins.length * 0.8) - 1]!, count: route.length, from: 'trips' };
  }
  const own = s.estimates[estimateKey(from, to, mode)];
  return own ? { typical: own, slow: own, count: route.length, from: 'estimate' } : null;
}

/** Every way you have gone, or estimated, for one route; quickest first. */
export function compareModes(trips: Trip[], s: TravelSettings, from: string, to: string, atMin: number | null): Array<{ mode: TravelMode; usual: Usual | null; count: number }> {
  return TRAVEL_MODES.map(([mode]) => ({
    mode,
    usual: usualTime(trips, s, from, to, mode, atMin),
    count: trips.filter((t) => t.from === from && t.to === to && t.mode === mode).length,
  }))
    .filter((r) => r.usual || r.count > 0)
    .sort((a, b) => (a.usual?.typical ?? 9999) - (b.usual?.typical ?? 9999));
}

/** A minute of the day as "HH:MM". */
export const fromMinutes = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** The minute of the day to leave, or null if that would be the day before. */
export function leaveByMin(arriveBy: string, usual: Usual, spareMin: number): number | null {
  const at = toMinutes(arriveBy) - usual.slow - spareMin;
  return at >= 0 ? at : null;
}

/** The leave time for the office, from your commute. */
export function commuteLeave(trips: Trip[], s: TravelSettings, arriveBy: string): { at: number; usual: Usual } | null {
  const usual = usualTime(trips, s, 'home', 'office', s.commuteMode, toMinutes(arriveBy) - 60);
  if (!usual) return null;
  const at = leaveByMin(arriveBy, usual, s.spareMin);
  return at === null ? null : { at, usual };
}

export interface TravelPlan {
  settings: TravelSettings;
  trips: Trip[];
  /** Office start, the time to be there by. */
  arriveBy: string | null;
  officeDays: number[];
  log: Record<string, OfficeDay | undefined>;
  /** The day of a trip going on now, or null. */
  goingOn: string | null;
}

/** "Time to leave" for one day, if it is a day at the office and you have not set off. */
export function leaveReminder(day: string, t: TravelPlan, leaveDays: string[], dayOf: (iso: string) => string): { key: string; time: string; title: string; body: string } | null {
  if (!t.settings.remind || !t.arriveBy || t.goingOn === day) return null;
  const record = t.log[day];
  const type = dayType(day, record, t.officeDays, leaveDays);
  // Not on a day at home, on leave or off.
  if (type !== null && type !== 'office' && type !== 'half-day') return null;
  if (record?.in || t.trips.some((x) => x.to === 'office' && dayOf(x.leftAt) === day)) return null;
  const leave = commuteLeave(t.trips, t.settings, t.arriveBy);
  if (!leave) return null;
  return {
    key: `leave:${day}`,
    time: fromMinutes(leave.at),
    title: 'Time to leave',
    body: `To be at the office by ${t.arriveBy}. It usually takes ${leave.usual.typical} min by ${modeLabel(t.settings.commuteMode).toLowerCase()}.`,
  };
}

/** Minutes and kilometres for the trips given, by mode. */
export function travelTotals(trips: Trip[]) {
  const byMode = TRAVEL_MODES.map(([mode]) => {
    const mine = trips.filter((t) => t.mode === mode);
    return { mode, trips: mine.length, minutes: mine.reduce((n, t) => n + tripMin(t), 0), km: Math.round(mine.reduce((n, t) => n + (t.km ?? 0), 0) * 10) / 10 };
  }).filter((m) => m.trips > 0);
  return { minutes: byMode.reduce((n, m) => n + m.minutes, 0), km: Math.round(byMode.reduce((n, m) => n + m.km, 0) * 10) / 10, byMode };
}

/** Times typed as "8:10, 08.40 9:05" to a tidy, sorted list. */
export function parseTimes(text: string): string[] {
  const found = new Set<string>();
  for (const [, h, m] of text.matchAll(/(\d{1,2})[:.](\d{2})/g)) {
    if (Number(h) < 24 && Number(m) < 60) found.add(`${h!.padStart(2, '0')}:${m}`);
  }
  return [...found].sort();
}

export const nextBus = (times: string[], nowMin: number) => times.find((t) => toMinutes(t) >= nowMin) ?? null;

export interface Stop {
  id: string;
  name: string;
  address: string;
}

/** Where a trip can start or end. Home and Office are always offered, saved or not. */
export function travelStops(places: Place[]): Stop[] {
  const sorted = sortPlaces(places);
  const home = sorted.find((p) => p.kind === 'home');
  const office = sorted.find((p) => p.kind === 'office');
  return [
    { id: 'home', name: home ? placeName(home) : 'Home', address: home?.address ?? '' },
    { id: 'office', name: office ? placeName(office) : 'Office', address: office?.address ?? '' },
    ...sorted.filter((p) => p !== home && p !== office).map((p) => ({ id: p.id, name: placeName(p), address: p.address })),
  ];
}

const MAPS_MODE: Record<TravelMode, string> = { walk: 'walking', bicycle: 'bicycling', motorbike: 'two-wheeler', car: 'driving', bus: 'transit', auto: 'driving', train: 'transit', other: 'driving' };

/** The route in Google Maps, for live traffic and buses. Null without a destination address. */
export function mapsUrl(from: string, to: string, mode: TravelMode): string | null {
  if (!to.trim()) return null;
  const origin = from.trim() ? `&origin=${encodeURIComponent(from.trim())}` : '';
  return `https://www.google.com/maps/dir/?api=1${origin}&destination=${encodeURIComponent(to.trim())}&travelmode=${MAPS_MODE[mode]}`;
}
