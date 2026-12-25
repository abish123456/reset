import { describe, expect, it } from 'vitest';
import { addFixes, EMPTY_TRACK, metresBetween, officeArrival, suggestTrips, trackKm, type Fix, type GeoEvent } from './index';

const at = (h: number, m = 0) => new Date(2026, 11, 22, h, m).getTime();
const ev = (spot: string, type: 'enter' | 'exit', h: number, m = 0): GeoEvent => ({ spot, type, at: at(h, m) });

describe('noticed trips', () => {
  const commute = [ev('home', 'exit', 9, 2), ev('office', 'enter', 9, 31)];
  it('suggests leaving one place and reaching another', () => {
    expect(suggestTrips(commute, [], [])).toMatchObject([{ from: 'home', to: 'office', leftAt: new Date(at(9, 2)).toISOString(), arrivedAt: new Date(at(9, 31)).toISOString() }]);
  });
  it('works whatever order the events come in', () => expect(suggestTrips([...commute].reverse(), [], [])).toHaveLength(1));
  it('ignores going out and coming back', () => expect(suggestTrips([ev('home', 'exit', 8), ev('home', 'enter', 8, 20)], [], [])).toEqual([]));
  it('takes the last time you left, after a wobble at the door', () => {
    const s = suggestTrips([ev('home', 'exit', 8, 50), ev('home', 'enter', 8, 51), ...commute], [], []);
    expect(s).toHaveLength(1);
    expect(s[0]!.leftAt).toBe(new Date(at(9, 2)).toISOString());
  });
  it('leaves out one already recorded or turned down', () => {
    expect(suggestTrips(commute, [{ leftAt: new Date(at(9)).toISOString(), arrivedAt: new Date(at(9, 30)).toISOString() }], [])).toEqual([]);
    const key = suggestTrips(commute, [], [])[0]!.key;
    expect(suggestTrips(commute, [], [key])).toEqual([]);
  });
  it('ignores a gap too long to be one trip, and an arrival with no leaving', () => {
    expect(suggestTrips([ev('home', 'exit', 6), ev('office', 'enter', 18)], [], [])).toEqual([]);
    expect(suggestTrips([ev('office', 'enter', 9)], [], [])).toEqual([]);
  });
  it('finds the first arrival at the office that day', () => {
    expect(officeArrival([ev('office', 'enter', 13), ev('office', 'enter', 9, 31), ev('home', 'enter', 8)], '2026-12-22')).toBe(at(9, 31));
    expect(officeArrival(commute, '2026-12-23')).toBeNull();
  });
});

describe('measured distance', () => {
  // 0.001 degrees of latitude is about 111 metres.
  const fix = (lat: number, sec: number, accuracy: number | null = 10): Fix => ({ lat, lon: 77, accuracy, at: sec * 1000 });
  it('measures between two positions', () => expect(Math.round(metresBetween({ lat: 12, lon: 77 }, { lat: 12.001, lon: 77 }))).toBe(111));
  it('adds up a route, batch by batch', () => {
    const a = addFixes(EMPTY_TRACK, [fix(12, 0), fix(12.001, 30)]);
    const b = addFixes(a, [fix(12.002, 60)]);
    expect(Math.round(b.metres)).toBe(222);
    expect(trackKm(b)).toBe(0.2);
  });
  it('skips vague positions, wobble and jumps', () => {
    const t = addFixes(EMPTY_TRACK, [fix(12, 0), fix(12.01, 10, 500), fix(12.00005, 20), fix(13, 30)]);
    expect(t.metres).toBe(0);
    expect(trackKm(t)).toBeNull();
  });
});
