/**
 * Automatic travel: the phone notices leaving and reaching saved places, and you confirm the trip.
 * Nothing is recorded until you do. Where your places are, and the route of a measured trip, stay on the phone.
 */
import { localDay } from './dates';
import { MAX_TRIP_MIN, type Trip } from './travel';

/** How close counts as being at a place. Smaller circles are missed too often. */
export const SPOT_RADIUS_M = 150;

export interface Spot {
  lat: number;
  lon: number;
}

export interface GeoEvent {
  /** "home", "office" or the id of another saved place. */
  spot: string;
  type: 'enter' | 'exit';
  at: number; // ms
}

export interface TripSuggestion {
  key: string;
  from: string;
  to: string;
  leftAt: string; // ISO
  arrivedAt: string; // ISO
}

/** Trips the phone noticed: left one place, reached another. Ones already recorded or turned down are left out. */
export function suggestTrips(events: GeoEvent[], trips: Array<Pick<Trip, 'leftAt' | 'arrivedAt'>>, dismissed: string[]): TripSuggestion[] {
  const out: TripSuggestion[] = [];
  let left: GeoEvent | null = null;
  for (const e of [...events].sort((a, b) => a.at - b.at)) {
    if (e.type === 'exit') { left = e; continue; }
    // Coming back to where you started is not a trip.
    if (left && left.spot !== e.spot) {
      const min = (e.at - left.at) / 60_000;
      const key = `${left.at}>${e.at}`;
      const recorded = trips.some((t) => Date.parse(t.leftAt) < e.at && Date.parse(t.arrivedAt) > left!.at);
      if (min >= 1 && min <= MAX_TRIP_MIN && !recorded && !dismissed.includes(key)) {
        out.push({ key, from: left.spot, to: e.spot, leftAt: new Date(left.at).toISOString(), arrivedAt: new Date(e.at).toISOString() });
      }
    }
    left = null;
  }
  return out;
}

/** When you first reached the office on this day, or null. */
export function officeArrival(events: GeoEvent[], day: string): number | null {
  const times = events.filter((e) => e.spot === 'office' && e.type === 'enter' && localDay(new Date(e.at)) === day).map((e) => e.at);
  return times.length ? Math.min(...times) : null;
}

/** One position from the phone while a trip is measured. */
export interface Fix {
  lat: number;
  lon: number;
  /** Metres the position may be wrong by. */
  accuracy: number | null;
  at: number; // ms
}

export interface Track {
  metres: number;
  last: Fix | null;
}

export const EMPTY_TRACK: Track = { metres: 0, last: null };

/** Straight-line metres between two positions. */
export function metresBetween(a: Spot, b: Spot): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Adds positions to a measured route, leaving out vague ones, standing-still wobble and impossible jumps. */
export function addFixes(track: Track, fixes: Fix[]): Track {
  let { metres, last } = track;
  for (const f of fixes) {
    if (f.accuracy !== null && f.accuracy > 60) continue;
    if (!last) { last = f; continue; }
    const d = metresBetween(last, f);
    const sec = (f.at - last.at) / 1000;
    if (d < 15 || sec <= 0) continue;
    if (d / sec > 70) continue; // faster than a train: the position jumped
    metres += d;
    last = f;
  }
  return { metres, last };
}

/** Too short a distance says nothing about the route. */
export const trackKm = (track: Track): number | null => (track.metres < 100 ? null : Math.round(track.metres / 100) / 10);
