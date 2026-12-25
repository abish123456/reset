import { deleteAccountError, friendlyAuthError, interpretSignUp, normalizeEmail, type AuthUser, type SignInResult, type SignUpResult } from '@reset/core';
import { AppState, Platform } from 'react-native';
import { supabase } from '../lib/supabase';
import { createFakeAuth } from './authFake';

/** Everything the app needs from an account system. The store only ever sees this, never Supabase. */
export interface AuthService {
  /** False when this build has no server details, so the app is local-only. */
  configured: boolean;
  /** Restore a saved session, if there is one. */
  init(): Promise<AuthUser | null>;
  onChange(cb: (user: AuthUser | null) => void): () => void;
  signUp(email: string, password: string): Promise<SignUpResult>;
  signIn(email: string, password: string): Promise<SignInResult>;
  /** Returns an error message, or null when signed out. Local data is never touched. */
  signOut(): Promise<string | null>;
  /**
   * Remove the account and everything kept with it, after checking the password.
   * Returns an error message, or null when it is gone. Local data is never touched.
   */
  deleteAccount(email: string, password: string): Promise<string | null>;
}

const toUser = (u: { id: string; email?: string | null } | null | undefined): AuthUser | null => (u ? { id: u.id, email: u.email ?? '' } : null);

function createSupabaseAuth(): AuthService {
  const client = supabase;
  if (!client) {
    return {
      configured: false,
      init: async () => null,
      onChange: () => () => {},
      signUp: async () => ({ kind: 'error', message: 'Sign-in is not set up in this build.' }),
      signIn: async () => ({ kind: 'error', message: 'Sign-in is not set up in this build.' }),
      signOut: async () => null,
      deleteAccount: async () => 'Sign-in is not set up in this build.',
    };
  }
  return {
    configured: true,
    async init() {
      // Without this, a phone that stays on for days keeps refreshing tokens in the background.
      if (Platform.OS !== 'web') {
        const sync = (s: string | null | undefined) => (s === 'active' ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh());
        sync(AppState.currentState);
        AppState.addEventListener('change', sync);
      }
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
        // Ask for the password again, so someone holding an unlocked phone cannot do this.
        const { data, error } = await client.auth.signInWithPassword({ email: normalizeEmail(email), password });
        if (error || !data.session) return deleteAccountError(error);
        const gone = await client.rpc('delete_my_account').setHeader('Authorization', `Bearer ${data.session.access_token}`);
        if (gone.error) return deleteAccountError(gone.error);
      } catch (e) {
        return deleteAccountError(e as Error);
      }
      // The account no longer exists, so this only clears the saved session.
      await client.auth.signOut({ scope: 'local' }).catch(() => {});
      return null;
    },
  };
}

/**
 * EXPO_PUBLIC_FAKE_AUTH is set only when building a throwaway copy of the app to click through the screens
 * without creating real accounts. A normal build never sets it.
 */
export const authService: AuthService = process.env.EXPO_PUBLIC_FAKE_AUTH === '1' ? createFakeAuth() : createSupabaseAuth();
