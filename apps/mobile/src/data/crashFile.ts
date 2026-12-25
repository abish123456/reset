import { File, Paths } from 'expo-file-system';

const file = () => new File(Paths.document, 'problems.json');

/** Phones: a small file of its own, read and written at once so it is saved even as the app closes. */
export function readCrashFile(): string | null {
  const f = file();
  return f.exists ? f.textSync() : null;
}

export function writeCrashFile(text: string): void {
  const f = file();
  if (!f.exists) f.create();
  f.writeSync(text);
}
