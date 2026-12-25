/** Account rules that do not depend on Supabase: what a valid sign-in looks like and what to tell the user. */

export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 72; // bcrypt, which Supabase uses, ignores anything past 72 bytes

export interface AuthUser {
  id: string;
  email: string;
  /** Signed up with Google, so there is no password to ask for. */
  googleOnly?: boolean;
}

export type AuthMode = 'signIn' | 'signUp';

/** Emails are compared lower-case and without stray spaces, so "Me@Mail.com " and "me@mail.com" are one account. */
export const normalizeEmail = (s: string): string => s.trim().toLowerCase();

// Deliberately loose: something@something.tld. The server decides what is really deliverable.
export const isEmail = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizeEmail(s));

export interface CredentialErrors {
  email?: string;
  password?: string;
}

/** Field-level problems to show before anything is sent. Empty object means good to go. */
export function checkCredentials(email: string, password: string, mode: AuthMode): CredentialErrors {
  const out: CredentialErrors = {};
  if (!email.trim()) out.email = 'Enter your email.';
  else if (!isEmail(email)) out.email = 'That does not look like an email address.';
  if (!password) out.password = 'Enter your password.';
  else if (mode === 'signUp') {
    if (password.length < MIN_PASSWORD) out.password = `Use at least ${MIN_PASSWORD} characters.`;
    else if (new TextEncoder().encode(password).length > MAX_PASSWORD) out.password = `Use ${MAX_PASSWORD} characters or fewer.`;
  }
  return out;
}

export type SignInResult = { kind: 'signedIn'; user: AuthUser } | { kind: 'error'; message: string };
export type SignUpResult = { kind: 'signedIn'; user: AuthUser } | { kind: 'confirmEmail'; email: string } | { kind: 'error'; message: string };

export interface RawAuthError {
  message?: string;
  code?: string;
  status?: number;
  name?: string;
}

/** Plain-language message for an error from the auth server or the network. Never shows raw server text. */
export function friendlyAuthError(err: RawAuthError | null | undefined, mode: AuthMode): string {
  const code = err?.code ?? '';
  const msg = (err?.message ?? '').toLowerCase();
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) return 'That email and password do not match. Check them and try again.';
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) return 'Confirm your email first. Open the link we sent you, then sign in.';
  if (code === 'user_already_exists' || code === 'email_exists' || msg.includes('already registered') || msg.includes('already been registered')) return 'There is already an account with this email. Try signing in instead.';
  if (code === 'weak_password' || msg.includes('password should') || msg.includes('weak password')) return `Choose a stronger password of at least ${MIN_PASSWORD} characters.`;
  if (code === 'over_email_send_rate_limit' || msg.includes('email rate limit')) return 'Too many emails were sent just now. Wait a little and try again.';
  if (code === 'over_request_rate_limit' || err?.status === 429 || msg.includes('rate limit') || msg.includes('too many')) return 'Too many tries. Wait a minute and try again.';
  if (code === 'signup_disabled' || msg.includes('signups not allowed')) return 'New accounts are closed right now.';
  if (code === 'email_address_invalid' || msg.includes('invalid email') || msg.includes('unable to validate email')) return 'That email address was not accepted. Check it and try again.';
  if (msg.includes('network') || msg.includes('failed to fetch') || msg.includes('fetch failed') || err?.name === 'AuthRetryableFetchError' || err?.status === 0) return 'Could not reach the server. Check your connection and try again. RE:SET still works offline.';
  if (err?.status && err.status >= 500) return 'The server had a problem. Try again in a moment.';
  return mode === 'signUp' ? 'Could not create the account. Try again.' : 'Could not sign in. Try again.';
}

/** What to say when deleting an account does not work. */
export function deleteAccountError(err: RawAuthError | null | undefined): string {
  if (err?.code === 'invalid_credentials' || (err?.message ?? '').toLowerCase().includes('invalid login credentials')) {
    return 'That password is not right. Nothing was deleted.';
  }
  const known = friendlyAuthError(err, 'signIn');
  return known.startsWith('Could not sign in') ? 'Could not delete the account. Try again.' : known;
}

/**
 * What a sign-up call means. With "confirm email" switched on in Supabase there is a user but no session:
 * the person has to open the link first. When the address is already taken Supabase answers the same way,
 * so we say the same thing and do not reveal which emails have accounts.
 */
export function interpretSignUp(data: { user: { id: string; email?: string | null } | null; session: unknown | null } | null, email: string): SignUpResult {
  if (!data || !data.user) return { kind: 'error', message: friendlyAuthError(null, 'signUp') };
  if (data.session) return { kind: 'signedIn', user: { id: data.user.id, email: data.user.email ?? normalizeEmail(email) } };
  return { kind: 'confirmEmail', email: normalizeEmail(email) };
}

/** What the address the browser came back with says. */
export type AuthRedirect = { kind: 'code'; code: string } | { kind: 'cancelled' } | { kind: 'error'; message: string };

export function readAuthRedirect(url: string): AuthRedirect {
  // The answer comes after "?", and some errors after "#".
  const params = new URLSearchParams(url.slice(url.search(/[?#]|$/) + 1).replace(/#/g, '&'));
  const code = params.get('code');
  if (code) return { kind: 'code', code };
  if (params.get('error') === 'access_denied' && !params.get('error_code')) return { kind: 'cancelled' };
  return { kind: 'error', message: 'Could not sign in with Google. Try again.' };
}

/** Where the account stands on this device. */
export type AccountState = { status: 'loading' } | { status: 'out' } | { status: 'in'; user: AuthUser };

/** The Account row in Settings. `syncText` says where sync stands once someone is signed in. */
export function accountSummary(state: AccountState, configured: boolean, syncText = ''): { title: string; detail: string } {
  if (!configured) return { title: 'Account', detail: 'Sign-in is not set up in this build. Everything works on this device.' };
  if (state.status === 'loading') return { title: 'Account', detail: 'Checking…' };
  if (state.status === 'out') return { title: 'Sign in or create an account', detail: 'Optional. Everything works without one.' };
  return { title: state.user.email, detail: syncText || 'Signed in' };
}
