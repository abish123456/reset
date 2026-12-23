/** Today's weather for the person's town, from Open-Meteo (free for non-commercial use, with credit). */
import { localDay } from './dates';

export interface Weather {
  town: string;
  day: string;
  temp: number;
  maxTemp: number;
  /** Chance of rain in percent for each hour of the day. */
  rain: number[];
  fetchedAt: string; // ISO
}

export const HOT_TEMP = 35;
const RAIN_LIKELY = 50;
const FRESH_MS = 3 * 3600_000;

export const geocodeUrl = (town: string) => `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(town.trim())}&count=1&language=en&format=json`;

export const forecastUrl = (lat: number, lon: number) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m&daily=temperature_2m_max&hourly=precipitation_probability&forecast_days=1&timezone=auto`;

/** The first match for a town name, or null. */
export function readPlace(json: unknown): { lat: number; lon: number } | null {
  const hit = (json as { results?: Array<{ latitude?: number; longitude?: number }> } | null)?.results?.[0];
  return typeof hit?.latitude === 'number' && typeof hit.longitude === 'number' ? { lat: hit.latitude, lon: hit.longitude } : null;
}

export function readForecast(json: unknown, town: string, now: Date): Weather | null {
  const f = json as { current?: { temperature_2m?: number }; daily?: { temperature_2m_max?: number[] }; hourly?: { precipitation_probability?: Array<number | null> } } | null;
  const temp = f?.current?.temperature_2m;
  const max = f?.daily?.temperature_2m_max?.[0];
  if (typeof temp !== 'number' || typeof max !== 'number') return null;
  return { town, day: localDay(now), temp: Math.round(temp), maxTemp: Math.round(max), rain: (f?.hourly?.precipitation_probability ?? []).map((n) => n ?? 0), fetchedAt: now.toISOString() };
}

export const needsWeather = (w: Weather | null, town: string, now: Date) =>
  !w || w.town !== town || w.day !== localDay(now) || now.getTime() - Date.parse(w.fetchedAt) > FRESH_MS;

export const isHot = (w: Weather | null, day: string) => !!w && w.day === day && w.maxTemp >= HOT_TEMP;

/** The highest chance of rain in the next three hours, if rain is likely. */
export function rainSoon(w: Weather | null, now: Date): number | null {
  if (!w || w.day !== localDay(now)) return null;
  const chance = Math.max(0, ...w.rain.slice(now.getHours(), now.getHours() + 3));
  return chance >= RAIN_LIKELY ? chance : null;
}
