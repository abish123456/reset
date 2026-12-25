import { describe, expect, it } from 'vitest';
import { accountSummary, checkCredentials, deleteAccountError, friendlyAuthError, interpretSignUp, isEmail, MIN_PASSWORD, normalizeEmail, readAuthRedirect } from './index';

describe('email', () => {
  it('trims and lower-cases', () => expect(normalizeEmail('  Me@Mail.COM ')).toBe('me@mail.com'));
  it('accepts normal addresses', () => {
    for (const e of ['a@b.co', 'first.last+tag@sub.example.org', ' me@mail.com ']) expect(isEmail(e)).toBe(true);
  });
  it('rejects things that are not addresses', () => {
    for (const e of ['', 'plain', 'a@b', '@b.com', 'a@.com', 'a b@c.com', 'a@b.c']) expect(isEmail(e)).toBe(false);
  });
});

describe('credential checks', () => {
  it('passes good sign-up details', () => expect(checkCredentials('me@mail.com', 'longenough1', 'signUp')).toEqual({}));
  it('asks for both fields', () => expect(checkCredentials('', '', 'signIn')).toEqual({ email: 'Enter your email.', password: 'Enter your password.' }));
  it('flags a bad email', () => expect(checkCredentials('nope', 'x', 'signIn').email).toMatch(/does not look like/));
  it('does not judge password length when signing in, so old shorter passwords still work', () => expect(checkCredentials('me@mail.com', 'abc', 'signIn')).toEqual({}));
  it('requires a minimum length when creating an account', () => {
    expect(checkCredentials('me@mail.com', 'a'.repeat(MIN_PASSWORD - 1), 'signUp').password).toMatch(/at least 8/);
    expect(checkCredentials('me@mail.com', 'a'.repeat(MIN_PASSWORD), 'signUp')).toEqual({});
  });
  it('caps length at 72 bytes, counting multi-byte characters', () => {
    expect(checkCredentials('me@mail.com', 'a'.repeat(72), 'signUp')).toEqual({});
    expect(checkCredentials('me@mail.com', 'a'.repeat(73), 'signUp').password).toMatch(/72/);
    expect(checkCredentials('me@mail.com', 'é'.repeat(37), 'signUp').password).toMatch(/72/); // 74 bytes
  });
});

describe('friendly errors', () => {
  it('wrong password', () => expect(friendlyAuthError({ code: 'invalid_credentials' }, 'signIn')).toMatch(/do not match/));
  it('wrong password by message only', () => expect(friendlyAuthError({ message: 'Invalid login credentials' }, 'signIn')).toMatch(/do not match/));
  it('unconfirmed email', () => expect(friendlyAuthError({ code: 'email_not_confirmed' }, 'signIn')).toMatch(/Confirm your email/));
  it('taken email', () => {
    expect(friendlyAuthError({ code: 'user_already_exists' }, 'signUp')).toMatch(/already an account/);
    expect(friendlyAuthError({ message: 'User already registered' }, 'signUp')).toMatch(/already an account/);
  });
  it('weak password', () => expect(friendlyAuthError({ code: 'weak_password' }, 'signUp')).toMatch(/stronger/));
  it('rate limits', () => {
    expect(friendlyAuthError({ code: 'over_email_send_rate_limit' }, 'signUp')).toMatch(/Too many emails/);
    expect(friendlyAuthError({ status: 429 }, 'signIn')).toMatch(/Too many tries/);
  });
  it('offline', () => {
    expect(friendlyAuthError({ message: 'Network request failed' }, 'signIn')).toMatch(/still works offline/);
    expect(friendlyAuthError({ name: 'AuthRetryableFetchError', status: 0, message: 'x' }, 'signIn')).toMatch(/still works offline/);
    expect(friendlyAuthError({ message: 'TypeError: Failed to fetch' }, 'signUp')).toMatch(/still works offline/);
  });
  it('server trouble', () => expect(friendlyAuthError({ status: 503, message: 'x' }, 'signIn')).toMatch(/server had a problem/));
  it('never leaks raw text for unknown errors', () => {
    const m = friendlyAuthError({ message: 'pq: relation "auth.users" exploded' }, 'signIn');
    expect(m).toBe('Could not sign in. Try again.');
    expect(friendlyAuthError(null, 'signUp')).toBe('Could not create the account. Try again.');
  });
});

describe('sign-up outcome', () => {
  const user = { id: 'u1', email: 'me@mail.com' };
  it('signed in when there is a session', () => expect(interpretSignUp({ user, session: {} }, 'me@mail.com')).toEqual({ kind: 'signedIn', user }));
  it('asks to confirm when there is no session', () => expect(interpretSignUp({ user, session: null }, ' Me@Mail.com')).toEqual({ kind: 'confirmEmail', email: 'me@mail.com' }));
  it('says the same for an address that already exists', () => expect(interpretSignUp({ user: { id: 'x', email: null }, session: null }, 'me@mail.com').kind).toBe('confirmEmail'));
  it('errors when nothing came back', () => {
    expect(interpretSignUp(null, 'a@b.co').kind).toBe('error');
    expect(interpretSignUp({ user: null, session: null }, 'a@b.co').kind).toBe('error');
  });
});

describe('settings summary', () => {
  it('not configured', () => expect(accountSummary({ status: 'out' }, false).detail).toMatch(/not set up/));
  it('signed out', () => expect(accountSummary({ status: 'out' }, true).title).toMatch(/Sign in/));
  it('signed in shows the email and where sync stands', () => {
    const s = accountSummary({ status: 'in', user: { id: 'u', email: 'me@mail.com' } }, true, 'Synced just now');
    expect(s).toEqual({ title: 'me@mail.com', detail: 'Synced just now' });
  });
});

describe('deleting an account', () => {
  it('says what went wrong in words that fit', () => {
    expect(deleteAccountError({ code: 'invalid_credentials' })).toBe('That password is not right. Nothing was deleted.');
    expect(deleteAccountError({ message: 'TypeError: Failed to fetch' })).toContain('Could not reach the server');
    expect(deleteAccountError({ code: 'PGRST202', message: 'Could not find the function' })).toBe('Could not delete the account. Try again.');
    expect(deleteAccountError(null)).toBe('Could not delete the account. Try again.');
  });
});

describe('what the browser comes back with after Google', () => {
  it('is a code to trade for a session', () => expect(readAuthRedirect('reset://auth?code=abc-123')).toEqual({ kind: 'code', code: 'abc-123' }));
  it('is quiet when the person says no', () => expect(readAuthRedirect('reset://auth?error=access_denied&error_description=x')).toEqual({ kind: 'cancelled' }));
  it('says something went wrong for anything else', () => {
    expect(readAuthRedirect('reset://auth?error=server_error').kind).toBe('error');
    expect(readAuthRedirect('reset://auth#error=access_denied&error_code=otp_expired').kind).toBe('error');
    expect(readAuthRedirect('reset://auth').kind).toBe('error');
  });
});
