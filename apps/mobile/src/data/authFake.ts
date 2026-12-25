import { deleteAccountError, friendlyAuthError, interpretSignUp, normalizeEmail, type AuthUser } from '@reset/core';
import type { AuthService } from './authService';

/**
 * A pretend account server for testing the screens in a browser. Used only when the app is built with
 * EXPO_PUBLIC_FAKE_AUTH=1. Rules, so every outcome can be reached:
 *   - an email containing "offline" cannot reach the server
 *   - an email containing "taken" is already registered (the real server hides this; so does this when confirming)
 *   - an email containing "confirm" needs the link clicked before it can sign in
 *   - anything else creates an account and signs in
 * Accounts and the session live in localStorage so a reload behaves like a real launch.
 */
const KEY = 'reset.fakeAuth';
interface Store { accounts: Record<string, { id: string; password: string; confirmed: boolean; google?: boolean }>; session: AuthUser | null; made?: number }

export function createFakeAuth(): AuthService {
  const read = (): Store => {
    try { return JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '') as Store; } catch { return { accounts: {}, session: null }; }
  };
  const write = (s: Store) => globalThis.localStorage?.setItem(KEY, JSON.stringify(s));
  const listeners = new Set<(u: AuthUser | null) => void>();
  const emit = (u: AuthUser | null) => listeners.forEach((l) => l(u));
  const wait = () => new Promise((r) => setTimeout(r, 350));
  const offline = (email: string) => email.includes('offline');

  return {
    configured: true,
    google: true,
    // Pretend the browser came back with one Google account.
    async signInWithGoogle() {
      await wait();
      const email = 'you@gmail.com';
      const s = read();
      s.accounts[email] ??= { id: `fake-${(s.made = (s.made ?? Object.keys(s.accounts).length) + 1)}`, password: '', confirmed: true, google: true };
      const user = { id: s.accounts[email]!.id, email, googleOnly: true };
      s.session = user;
      write(s);
      emit(user);
      return { kind: 'signedIn', user };
    },
    init: async () => read().session,
    onChange(cb) {
      listeners.add(cb);
      return () => { listeners.delete(cb); };
    },
    async signUp(emailIn, password) {
      const email = normalizeEmail(emailIn);
      await wait();
      if (offline(email)) return { kind: 'error', message: friendlyAuthError({ message: 'Failed to fetch' }, 'signUp') };
      const s = read();
      const needsConfirm = email.includes('confirm') || email.includes('taken');
      if (s.accounts[email] && !needsConfirm) return { kind: 'error', message: friendlyAuthError({ code: 'user_already_exists' }, 'signUp') };
      // Ids are never reused, so a new account cannot pick up a deleted one's data.
      if (!s.accounts[email]) s.accounts[email] = { id: `fake-${(s.made = (s.made ?? Object.keys(s.accounts).length) + 1)}`, password, confirmed: !needsConfirm };
      const user = { id: s.accounts[email]!.id, email };
      if (!needsConfirm) s.session = user;
      write(s);
      const out = interpretSignUp({ user, session: needsConfirm ? null : {} }, email);
      if (out.kind === 'signedIn') emit(user);
      return out;
    },
    async signIn(emailIn, password) {
      const email = normalizeEmail(emailIn);
      await wait();
      if (offline(email)) return { kind: 'error', message: friendlyAuthError({ message: 'Failed to fetch' }, 'signIn') };
      const s = read();
      const a = s.accounts[email];
      if (!a || a.password !== password) return { kind: 'error', message: friendlyAuthError({ code: 'invalid_credentials' }, 'signIn') };
      if (!a.confirmed) return { kind: 'error', message: friendlyAuthError({ code: 'email_not_confirmed' }, 'signIn') };
      const user = { id: a.id, email };
      s.session = user;
      write(s);
      emit(user);
      return { kind: 'signedIn', user };
    },
    async signOut() {
      const s = read();
      s.session = null;
      write(s);
      emit(null);
      return null;
    },
    async deleteAccount(emailIn, password) {
      const email = normalizeEmail(emailIn);
      await wait();
      if (offline(email) || globalThis.localStorage?.getItem('reset.fakeOffline') === '1') return deleteAccountError({ message: 'Failed to fetch' });
      const s = read();
      const a = s.accounts[email];
      if (!a || (password === null ? !a.google : a.password !== password)) return deleteAccountError({ code: 'invalid_credentials' });
      delete s.accounts[email];
      s.session = null;
      write(s);
      globalThis.localStorage?.removeItem(`reset.fakeSync.${a.id}`);
      emit(null);
      return null;
    },
  };
}
