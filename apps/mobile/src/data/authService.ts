import { deleteAccountError, friendlyAuthError, interpretSignUp, normalizeEmail, type AuthUser, type SignInResult, type SignUpResult } from '@reset/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { server, supabase } from '../lib/supabase';
import { createFakeAuth } from './authFake';
import { createGoogle } from './googleSignIn';

/** Everything the app needs from an account system. The store only ever sees this, never Supabase. */
export interface AuthService {
  /** False when this build has no server details, so the app is local-only. */
  configured: boolean;
  /** Restore a saved session, if there is one. */
  init(): Promise<AuthUser | null>;
  onChange(cb: (user: AuthUser | null) => void): () => void;
  signUp(email: string, password: string): Promise<SignUpResult>;
  signIn(email: string, password: string): Promise<SignInResult>;
  /** Whether Google sign-in can be offered here: on the phone, not in the computer app. */
  google: boolean;
  signInWithGoogle(): Promise<SignInResult | { kind: 'cancelled' }>;
  /** Returns an error message, or null when signed out. Local data is never touched. */
  signOut(): Promise<string | null>;
  /**
   * Remove the account and everything kept with it, after checking the password, or with a null
   * password after signing in with Google once more.
   * Returns an error message, or null when it is gone. Local data is never touched.
   */
  deleteAccount(email: string, password: string | null): Promise<string | null>;
}

type ServerUser = { id: string; email?: string | null; app_metadata?: { providers?: string[] } };

const toUser = (u: ServerUser | null | undefined): AuthUser | null => {
  if (!u) return null;
  const providers = u.app_metadata?.providers;
  return { id: u.id, email: u.email ?? '', ...(providers && !providers.includes('email') ? { googleOnly: true } : {}) };
};

/** A second, throwaway sign-in that leaves the saved one alone. */
function throwawayClient(to: { url: string; anonKey: string }): SupabaseClient {
  const kept = new Map<string, string>();
  return createClient(to.url, to.anonKey, {
    auth: {
      storageKey: 'reset-confirm', autoRefreshToken: false, detectSessionInUrl: false, flowType: 'pkce',
      storage: {
        getItem: async (k) => kept.get(k) ?? null,
        setItem: async (k, v) => { kept.set(k, v); },
        removeItem: async (k) => { kept.delete(k); },
      },
    },
  });
}

function createSupabaseAuth(): AuthService {
  const client = supabase;
  if (!client) {
    return {
      configured: false,
      init: async () => null,
      onChange: () => () => {},
      signUp: async () => ({ kind: 'error', message: 'Sign-in is not set up in this build.' }),
      signIn: async () => ({ kind: 'error', message: 'Sign-in is not set up in this build.' }),
      google: false,
      signInWithGoogle: async () => ({ kind: 'error', message: 'Sign-in is not set up in this build.' }),
      signOut: async () => null,
      deleteAccount: async () => 'Sign-in is not set up in this build.',
    };
  }
  const google = Platform.OS === 'web' || !server ? null : createGoogle(client, server);
  /** Delete the account the given session belongs to. */
  const remove = async (accessToken: string) => {
    const gone = await client.rpc('delete_my_account').setHeader('Authorization', `Bearer ${accessToken}`);
    if (gone.error) return deleteAccountError(gone.error);
    // The account no longer exists, so this only clears the saved session.
    await client.auth.signOut({ scope: 'local' }).catch(() => {});
    return null;
  };
  return {
    configured: true,
    google: !!google,
    async signInWithGoogle() {
      if (!google) return { kind: 'error', message: 'Google sign-in works on the phone app.' };
      const r = await google.ask(client);
      if (r.kind !== 'session') return r;
      return { kind: 'signedIn', user: toUser(r.session.user)! };
    },
    async init() {
      // Without this, a phone that stays on for days keeps refreshing tokens in the background.
      if (Platform.OS !== 'web') {
        const sync = (s: string | null | undefined) => (s === 'active' ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh());
        sync(AppState.currentState);
        AppState.addEventListener('change', sync);
      }
      google?.listen();
      try {
        const { data } = await client.auth.getSession();
        return toUser(data.session?.user);
      } catch {
        return null; // offline at launch is normal; the saved session is still there for next time
      }
    },
    onChange(cb) {
      const { data } = client.auth.onAuthStateChange((_event, session) => cb(toUser(session?.user)));
      return () => data.subscription.unsubscribe();
    },
    async signUp(email, password) {
      try {
        const { data, error } = await client.auth.signUp({ email: normalizeEmail(email), password });
        if (error) return { kind: 'error', message: friendlyAuthError(error, 'signUp') };
        return interpretSignUp(data, email);
      } catch (e) {
        return { kind: 'error', message: friendlyAuthError(e as Error, 'signUp') };
      }
    },
    async signIn(email, password) {
      try {
        const { data, error } = await client.auth.signInWithPassword({ email: normalizeEmail(email), password });
        if (error || !data.user) return { kind: 'error', message: friendlyAuthError(error, 'signIn') };
        return { kind: 'signedIn', user: { id: data.user.id, email: data.user.email ?? normalizeEmail(email) } };
      } catch (e) {
        return { kind: 'error', message: friendlyAuthError(e as Error, 'signIn') };
      }
    },
    async signOut() {
      try {
        const { error } = await client.auth.signOut({ scope: 'local' });
        return error ? 'Could not sign out. Check your connection and try again.' : null;
      } catch {
        return 'Could not sign out. Check your connection and try again.';
      }
    },
    async deleteAccount(email, password) {
      try {
        // Ask them to sign in again, so someone holding an unlocked phone cannot do this.
        if (password === null) {
          if (!google || !server) return 'Delete a Google account from the phone app.';
          const { data } = await client.auth.getSession();
          const r = await google.ask(throwawayClient(server));
          if (r.kind === 'cancelled') return 'Nothing was deleted.';
          if (r.kind === 'error') return r.message;
          if (r.session.user.id !== data.session?.user.id) return 'That is a different Google account. Nothing was deleted.';
          return await remove(r.session.access_token);
        }
        const { data, error } = await client.auth.signInWithPassword({ email: normalizeEmail(email), password });
        if (error || !data.session) return deleteAccountError(error);
        return await remove(data.session.access_token);
      } catch (e) {
        return deleteAccountError(e as Error);
      }
    },
  };
}

/**
 * EXPO_PUBLIC_FAKE_AUTH is set only when building a throwaway copy of the app to click through the screens
 * without creating real accounts. A normal build never sets it.
 */
export const authService: AuthService = process.env.EXPO_PUBLIC_FAKE_AUTH === '1' ? createFakeAuth() : createSupabaseAuth();
