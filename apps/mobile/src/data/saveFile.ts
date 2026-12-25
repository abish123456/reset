import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export interface SavedFile {
  /** Short, plain-language result for the screen. */
  message: string;
}

/** Phones: write the file to the app's cache, then open the share sheet so it can go to Drive, WhatsApp, email or Files. */
export async function saveTextFile(name: string, text: string, mime: string): Promise<SavedFile> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.writeSync(text);
  if (!(await Sharing.isAvailableAsync())) {
    return { message: `Saved ${name} inside the app, but this device cannot share files.` };
  }
  await Sharing.shareAsync(file.uri, { mimeType: mime, dialogTitle: 'Save your RE:SET data' });
  return { message: `${name} is ready. Pick where to keep it in the share sheet.` };
}
