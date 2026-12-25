import { addCrash, cleanError, localDay, type CrashNote } from '@reset/core';
import { Platform } from 'react-native';
import app from '../../app.json';
import { readCrashFile, writeCrashFile } from './crashFile';

/** The screen last opened, to say where something went wrong. */
let screen = 'start';
export const setCrashScreen = (name: string) => { screen = name; };

/** Which version and phone this is, to make a problem easier to find. Nothing that identifies the person. */
export function about(): { app: string; device: string } {
  const c = Platform.OS === 'android' ? Platform.constants : null;
  return { app: app.expo.version, device: c ? `Android ${c.Release} · ${c.Brand} ${c.Model}` : 'Computer or browser' };
}

export function listCrashes(): CrashNote[] {
  try {
    const saved: unknown = JSON.parse(readCrashFile() ?? '[]');
    return Array.isArray(saved) ? (saved as CrashNote[]) : [];
  } catch {
    return [];
  }
}

export function noteCrash(error: unknown, closed = false): void {
  try {
    const now = new Date();
    const next = addCrash(listCrashes(), { message: cleanError(error), screen, closed }, localDay(now), now);
    writeCrashFile(JSON.stringify(next));
  } catch {
    // Noting a problem must never cause another one.
  }
}
