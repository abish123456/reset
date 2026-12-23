import { forecastUrl, geocodeUrl, readForecast, readPlace, type Weather } from '@reset/core';

const get = async (url: string): Promise<unknown> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Weather request failed: ${r.status}`);
  return r.json();
};

/** Today's weather for a town, or null if it cannot be had. Only the town name leaves the device. */
export async function fetchWeather(town: string): Promise<Weather | null> {
  try {
    const place = readPlace(await get(geocodeUrl(town)));
    return place ? readForecast(await get(forecastUrl(place.lat, place.lon)), town, new Date()) : null;
  } catch {
    return null;
  }
}
