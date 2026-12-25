/**
 * Sign in with Google through the phone's own browser. The browser ends on reset://auth, which opens
 * the app again with a one-time code that only this app can trade for a session. No extra library.
 */
import { friendlyAuthError, readAuthRedirect } from '@reset/core';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { AppState, Linking } from 'react-native';

const RETURN_TO = 'reset://auth';
/** Back in the app this long with nothing from the browser means it was given up. */
const GAVE_UP_MS = 2000;

export type GoogleResult = { kind: 'session'; session: Session } | { kind: 'cancelled' } | { kind: 'error'; message: string };

const failed = (message: string): GoogleResult => ({ kind: 'error', message });

export function createGoogle(main: SupabaseClient, server: { url: string; anonKey: string }) {
  let waiting: { client: SupabaseClient; arrived(): void; done(r: GoogleResult): void } | null = null;
  let used = '';

  async function exchange(client: SupabaseClient, url: string): Promise<GoogleResult> {
    const back = readAuthRedirect(url);
    if (back.kind !== 'code') return back;
    try {
      const { data, error } = await client.auth.exchangeCodeForSession(back.code);
      return error || !data.session ? failed(friendlyAuthError(error, 'signIn')) : { kind: 'session', session: data.session };
    } catch (e) {
      return failed(friendlyAuthError(e as Error, 'signIn'));
    }
  }

  async function finish(url: string) {
    if (!url.startsWith(RETURN_TO) || url === used) return;
    used = url;
    const asked = waiting;
    asked?.arrived();
    const result = await exchange(asked?.client ?? main, url);
    asked?.done(result);
  }

  /** Whether the server has Google switched on, so the browser is not opened only to show an error. */
  async function switchedOn(): Promise<boolean> {
    const res = await fetch(`${server.url}/auth/v1/settings`, { headers: { apikey: server.anonKey } });
    const body = (await res.json()) as { external?: { google?: boolean } };
    return !!body.external?.google;
  }

  return {
    /** Also catches the return when the phone closed the app while the browser was open. */
    listen() {
      Linking.addEventListener('url', ({ url }) => void finish(url));
      void Linking.getInitialURL().then((url) => { if (url) void finish(url); });
    },
    async ask(client: SupabaseClient): Promise<GoogleResult> {
      let page: string;
      try {
        if (!(await switchedOn())) return failed('Google sign-in is not switched on yet. Use email and password for now.');
        const { data, error } = await client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: RETURN_TO, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
        });
        if (error || !data.url) return failed(friendlyAuthError(error, 'signIn'));
        page = data.url;
      } catch (e) {
        return failed(friendlyAuthError(e as Error, 'signIn'));
      }
      waiting?.done({ kind: 'cancelled' });
      return new Promise((resolve) => {
        let left = false;
        let over = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const state = AppState.addEventListener('change', (s) => {
          clearTimeout(timer);
          if (s !== 'active') left = true;
          else if (left) timer = setTimeout(() => done({ kind: 'cancelled' }), GAVE_UP_MS);
        });
        const arrived = () => { clearTimeout(timer); state.remove(); };
        const done = (r: GoogleResult) => {
          if (over) return;
          over = true;
          arrived();
          if (waiting?.done === done) waiting = null;
          resolve(r);
        };
        waiting = { client, arrived, done };
        Linking.openURL(page).catch(() => done(failed('Could not open the browser.')));
      });
    },
  };
}
