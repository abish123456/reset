/** The phone's location: watching saved places, and measuring a trip. See geo.web.ts for the browser. */
import { addFixes, EMPTY_TRACK, SPOT_RADIUS_M, trackKm, type GeoEvent, type Spot, type Track } from '@reset/core';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import native from '../../modules/reset-geo';

export const canNoticeTrips = native !== null;

const TRACK_TASK = 'reset-trip-distance';

const readTrack = (): Track => {
  const raw = native?.getTrack();
  return raw ? (JSON.parse(raw) as Track) : EMPTY_TRACK;
};

// Has to be set up as the app loads, not inside a screen.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TRACK_TASK, async ({ data, error }) => {
  if (error || !data || !native) return;
  const fixes = data.locations.map((l) => ({ lat: l.coords.latitude, lon: l.coords.longitude, accuracy: l.coords.accuracy, at: l.timestamp }));
  native.setTrack(JSON.stringify(addFixes(readTrack(), fixes)));
});

/** Location while the app is open. */
export async function askForLocation(): Promise<boolean> {
  return (await Location.requestForegroundPermissionsAsync()).granted;
}

/** "Allow all the time", needed to notice places with the app closed. Android opens its settings for this. */
export async function askForBackground(): Promise<boolean> {
  return (await askForLocation()) && (await Location.requestBackgroundPermissionsAsync()).granted;
}

export async function hasBackground(): Promise<boolean> {
  return (await Location.getBackgroundPermissionsAsync()).granted;
}

/** Watching places needs the network kind of location (Google's "Location Accuracy"); GPS alone is not enough. */
export async function phoneCanWatch(): Promise<boolean> {
  try {
    const s = await Location.getProviderStatusAsync();
    return s.locationServicesEnabled && s.networkAvailable !== false;
  } catch {
    return true;
  }
}

export async function whereAmI(): Promise<Spot | null> {
  const read = async (mayShowUserSettingsDialog: boolean) => {
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog });
    return { lat: p.coords.latitude, lon: p.coords.longitude };
  };
  try {
    if (!(await askForLocation())) return null;
    // Turning down the phone's "better accuracy" question still leaves GPS.
    return await read(true).catch(() => read(false));
  } catch {
    return null;
  }
}

/** Watches these places. An empty list stops. False if the phone refused. */
export async function watchSpots(spots: Array<Spot & { id: string; name: string }>): Promise<boolean> {
  if (!native) return false;
  try {
    await native.watch(JSON.stringify(spots.map((s) => ({ ...s, radius: SPOT_RADIUS_M }))));
    return true;
  } catch {
    return false;
  }
}

export function readEvents(): GeoEvent[] {
  return native ? (JSON.parse(native.getEvents()) as GeoEvent[]) : [];
}

export function dropEvents(before: number): void {
  native?.dropEvents(before);
}

/** Follows the route until stopped, with a notification showing the whole time. */
export async function startMeasuring(what: 'trip' | 'walk'): Promise<boolean> {
  if (!native) return false;
  try {
    if (!(await askForLocation())) return false;
    native.setTrack(null);
    await Location.startLocationUpdatesAsync(TRACK_TASK, {
      accuracy: Location.Accuracy.High,
      distanceInterval: 30,
      foregroundService: {
        notificationTitle: `Measuring your ${what}`,
        notificationBody: what === 'walk' ? 'Stops when you stop the walk.' : 'Stops when you tap Arrived.',
        killServiceOnDestroy: false,
      },
    });
    return true;
  } catch {
    return false;
  }
}

/** Stops following and gives the kilometres, or null if there is nothing worth keeping. */
export async function stopMeasuring(): Promise<number | null> {
  if (!native) return null;
  try {
    if (!(await Location.hasStartedLocationUpdatesAsync(TRACK_TASK))) return null;
    await Location.stopLocationUpdatesAsync(TRACK_TASK);
    const km = trackKm(readTrack());
    native.setTrack(null);
    return km;
  } catch {
    return null;
  }
}
