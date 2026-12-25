import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Session tokens live in the device's secure storage, not plain AsyncStorage.
 * On web (and the Tauri desktop shell) there is no SecureStore, so fall back to localStorage.
 */
const storage = {
  getItem: (key: string) =>
    Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.getItem(key) ?? null) : SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) =>
    Platform.OS === 'web' ? Promise.resolve(void globalThis.localStorage?.setItem(key, value)) : SecureStore.setItemAsync(key, value),
  removeItem: (key: string) =>
    Platform.OS === 'web' ? Promise.resolve(void globalThis.localStorage?.removeItem(key)) : SecureStore.deleteItemAsync(key),
};

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** The app runs fully offline without Supabase. `null` means "sync is not configured yet". */
export const supabase =
  url && anonKey
    ? createClient(url, anonKey, {
        // pkce: what comes back from the browser after Google sign-in is useless to any other app.
        auth: { storage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, flowType: 'pkce' },
      })
    : null;

export const syncConfigured = supabase !== null;
/** The server's public address and key, or null when there is none. */
export const server = url && anonKey ? { url, anonKey } : null;
