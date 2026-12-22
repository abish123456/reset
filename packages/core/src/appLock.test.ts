import { describe, expect, it } from 'vitest';
import { authOutcome, DEFAULT_LOCK_SETTINGS, mergeLockSettings, shouldLockOnReturn } from './index';

describe('lock settings', () => {
  it('is off by default', () => expect(DEFAULT_LOCK_SETTINGS).toEqual({ enabled: false, graceSec: 30 }));
  it('merges saved values', () => expect(mergeLockSettings({ enabled: true, graceSec: 300 })).toEqual({ enabled: true, graceSec: 300 }));
  it('treats nothing saved as off', () => {
    expect(mergeLockSettings(null)).toEqual(DEFAULT_LOCK_SETTINGS);
    expect(mergeLockSettings(undefined)).toEqual(DEFAULT_LOCK_SETTINGS);
  });
  it('only a real true turns it on', () => {
    expect(mergeLockSettings({ enabled: 'yes' as unknown as boolean }).enabled).toBe(false);
    expect(mergeLockSettings({ enabled: 1 as unknown as boolean }).enabled).toBe(false);
  });
  it('ignores a damaged grace time', () => {
    expect(mergeLockSettings({ enabled: true, graceSec: -5 }).graceSec).toBe(30);
    expect(mergeLockSettings({ enabled: true, graceSec: NaN }).graceSec).toBe(30);
    expect(mergeLockSettings({ enabled: true, graceSec: '60' as unknown as number }).graceSec).toBe(30);
    expect(mergeLockSettings({ enabled: true, graceSec: 0 }).graceSec).toBe(0);
  });
});

describe('locking on return', () => {
  const on = { enabled: true, graceSec: 30 };
  const t = 1_000_000;
  it('never locks when the lock is off', () => expect(shouldLockOnReturn({ enabled: false, graceSec: 0 }, t, t + 999_999)).toBe(false));
  it('does not lock if the app never left', () => expect(shouldLockOnReturn(on, null, t)).toBe(false));
  it('stays open for a quick look away', () => expect(shouldLockOnReturn(on, t, t + 29_999)).toBe(false));
  it('locks at the grace time and after', () => {
    expect(shouldLockOnReturn(on, t, t + 30_000)).toBe(true);
    expect(shouldLockOnReturn(on, t, t + 600_000)).toBe(true);
  });
  it('"right away" locks every time', () => expect(shouldLockOnReturn({ enabled: true, graceSec: 0 }, t, t)).toBe(true));
  it('locks if the clock went backwards', () => expect(shouldLockOnReturn(on, t, t - 1)).toBe(true));
});

describe('what to do with the phone prompt result', () => {
  it('lets the user in on success', () => expect(authOutcome({ success: true })).toEqual({ kind: 'unlocked' }));
  it('lets the user in, with a reason, when the phone has no screen lock', () => {
    for (const error of ['not_enrolled', 'passcode_not_set', 'not_available']) expect(authOutcome({ success: false, error }).kind).toBe('unavailable');
  });
  it('stays locked when cancelled, locked out or failed', () => {
    for (const error of ['user_cancel', 'system_cancel', 'app_cancel', 'lockout', 'authentication_failed', 'timeout', 'unknown']) expect(authOutcome({ success: false, error }).kind).toBe('retry');
    expect(authOutcome({ success: false }).kind).toBe('retry');
  });
  it('words the same results for switching the lock on', () => {
    expect(authOutcome({ success: false, error: 'user_cancel' }, 'enable')).toMatchObject({ kind: 'retry', message: expect.stringContaining('not turned on') });
    expect(authOutcome({ success: false, error: 'authentication_failed' }, 'enable')).toMatchObject({ kind: 'retry', message: expect.stringContaining('still off') });
    expect(authOutcome({ success: false, error: 'not_enrolled' }, 'enable')).toMatchObject({ kind: 'unavailable', message: expect.stringContaining('Set one up') });
    expect(authOutcome({ success: true }, 'enable')).toEqual({ kind: 'unlocked' });
  });
  it('explains a lockout', () => expect(authOutcome({ success: false, error: 'lockout' })).toMatchObject({ message: expect.stringContaining('Too many') }));
});
