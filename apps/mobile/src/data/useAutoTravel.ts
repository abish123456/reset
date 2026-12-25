/** Automatic travel on this phone: which places are watched, and the trips noticed. None of it is synced. */
import { officeArrival, suggestTrips, type Repo, type Spot, type Stop, type Trip, type TripSuggestion } from '@reset/core';
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { askForBackground, canNoticeTrips, dropEvents, hasBackground, phoneCanWatch, readEvents, watchSpots, whereAmI } from './geo';

interface Saved {
  on: boolean;
  /** Keep the route of a trip to measure its kilometres. */
  measure: boolean;
  spots: Record<string, Spot>;
  /** Suggestions turned down or used. */
  done: string[];
}

const EMPTY: Saved = { on: false, measure: false, spots: {}, done: [] };
const KEY = 'geo.settings';
/** Noticed places older than this are forgotten. */
const KEEP_MS = 2 * 86_400_000;

export interface AutoTravel {
  available: boolean;
  on: boolean;
  measure: boolean;
  /** True when the phone's location settings stop it from watching places. */
  blocked: boolean;
  spots: Record<string, Spot>;
  suggestions: TripSuggestion[];
  /** When you reached the office today, if it was noticed and not turned down. */
  officeArrivedAt: number | null;
  /** False if "Allow all the time" was not given. */
  turnOn(): Promise<boolean>;
  turnOff(): Promise<void>;
  setMeasure(on: boolean): Promise<void>;
  /** "not-watching": the position is kept, but the phone would not start watching it. */
  setSpotHere(id: string): Promise<'saved' | 'no-location' | 'not-watching'>;
  removeSpot(id: string): Promise<void>;
  dismiss(key: string): Promise<void>;
}

export function useAutoTravel({ repo, ready, tick, today, stops, trips }: {
  repo: MutableRefObject<Repo | null>;
  ready: boolean;
  /** Changes once a minute and when the app comes back. */
  tick: number;
  today: string;
  stops: Stop[];
  trips: Trip[];
}): AutoTravel & { readonly measureRef: MutableRefObject<boolean> } {
  const [saved, setSaved] = useState<Saved>(EMPTY);
  const savedRef = useRef(EMPTY);
  const measureRef = useRef(false);
  const [events, setEvents] = useState(readEvents);
  const [blocked, setBlocked] = useState(false);
  const stopsRef = useRef(stops);
  stopsRef.current = stops;

  const watch = useCallback((s: Saved) => watchSpots(
    s.on ? stopsRef.current.filter((p) => s.spots[p.id]).map((p) => ({ id: p.id, name: p.name, ...s.spots[p.id]! })) : [],
  ), []);

  const keep = useCallback(async (next: Saved) => {
    savedRef.current = next;
    measureRef.current = next.measure;
    setSaved(next);
    await repo.current!.setSetting(KEY, next);
  }, [repo]);

  useEffect(() => {
    if (!ready || !canNoticeTrips) return;
    void (async () => {
      const found = { ...EMPTY, ...((await repo.current!.getSetting<Saved>(KEY)) ?? {}) };
      savedRef.current = found;
      measureRef.current = found.measure;
      setSaved(found);
      // The phone forgets watched places after a restart or when location was off.
      if (found.on && (await hasBackground())) await watch(found);
    })();
  }, [ready, repo, watch]);

  useEffect(() => {
    if (!canNoticeTrips) return;
    dropEvents(Date.now() - KEEP_MS);
    setEvents(readEvents());
    void phoneCanWatch().then((can) => setBlocked(!can));
  }, [tick]);

  const arrived = saved.on ? officeArrival(events, today) : null;

  return {
    available: canNoticeTrips,
    on: saved.on,
    measure: saved.measure,
    measureRef,
    blocked: saved.on && blocked,
    spots: saved.spots,
    suggestions: saved.on ? suggestTrips(events, trips, saved.done) : [],
    officeArrivedAt: arrived !== null && !saved.done.includes(`in:${today}`) ? arrived : null,
    async turnOn() {
      if (!(await askForBackground())) return false;
      const next = { ...savedRef.current, on: true };
      await keep(next);
      await watch(next);
      setBlocked(!(await phoneCanWatch()));
      return true;
    },
    async turnOff() {
      const next = { ...savedRef.current, on: false };
      await keep(next);
      await watch(next);
      dropEvents(Number.MAX_SAFE_INTEGER);
      setEvents([]);
    },
    setMeasure: (measure) => keep({ ...savedRef.current, measure }),
    async setSpotHere(id) {
      const here = await whereAmI();
      if (!here) return 'no-location';
      const next = { ...savedRef.current, spots: { ...savedRef.current.spots, [id]: here } };
      await keep(next);
      const watching = await watch(next);
      const can = await phoneCanWatch();
      setBlocked(!can);
      return !next.on || (watching && can) ? 'saved' : 'not-watching';
    },
    async removeSpot(id) {
      const spots = { ...savedRef.current.spots };
      delete spots[id];
      const next = { ...savedRef.current, spots };
      await keep(next);
      await watch(next);
    },
    dismiss: (key) => keep({ ...savedRef.current, done: [...savedRef.current.done.filter((k) => k !== key), key].slice(-50) }),
  };
}
