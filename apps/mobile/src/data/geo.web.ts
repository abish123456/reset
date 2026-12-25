/**
 * The browser has no background location. A build made with EXPO_PUBLIC_FAKE_GEO=1 pretends it does,
 * reading places noticed from localStorage, so the screens can be tried.
 */
import type { GeoEvent, Spot } from '@reset/core';

const fake = process.env.EXPO_PUBLIC_FAKE_GEO === '1';

export const canNoticeTrips = fake;

export const askForLocation = async (): Promise<boolean> => fake;
export const askForBackground = async (): Promise<boolean> => fake;
export const hasBackground = async (): Promise<boolean> => fake;
export const whereAmI = async (): Promise<Spot | null> => (fake ? { lat: 12.97, lon: 77.59 } : null);
export const watchSpots = async (_spots: Array<Spot & { id: string; name: string }>): Promise<boolean> => fake;
export function readEvents(): GeoEvent[] {
  return fake ? (JSON.parse(localStorage.getItem('reset.fakegeo') ?? '[]') as GeoEvent[]) : [];
}
export function dropEvents(before: number): void {
  if (fake) localStorage.setItem('reset.fakegeo', JSON.stringify(readEvents().filter((e) => e.at >= before)));
}
export const startMeasuring = async (_what: 'trip' | 'walk'): Promise<boolean> => fake;
export const stopMeasuring = async (): Promise<number | null> => (fake ? 6.4 : null);

export async function phoneCanWatch(): Promise<boolean> {
  return true;
}
