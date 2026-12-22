/** App lock: ask for the phone's fingerprint, face or PIN on launch and after some time away. */
export interface LockSettings {
  enabled: boolean;
  /** Seconds the app may stay in the background before it locks again. 0 = every time. */
  graceSec: number;
}

export const DEFAULT_LOCK_SETTINGS: LockSettings = { enabled: false, graceSec: 30 };

export const GRACE_OPTIONS: ReadonlyArray<{ sec: number; label: string }> = [
  { sec: 0, label: 'Right away' },
  { sec: 30, label: 'After 30 seconds' },
  { sec: 300, label: 'After 5 minutes' },
];

/** Saved values from an older or damaged record never break the lock: anything odd falls back to the default. */
export function mergeLockSettings(saved: Partial<LockSettings> | null | undefined): LockSettings {
  const grace = saved?.graceSec;
  return {
    enabled: saved?.enabled === true,
    graceSec: typeof grace === 'number' && Number.isFinite(grace) && grace >= 0 ? grace : DEFAULT_LOCK_SETTINGS.graceSec,
  };
}

/**
 * Called when the app comes back to the front. `leftAt` is when it went to the background (ms), or null if it did not.
 * If the clock went backwards the answer is "lock", since the time away can't be trusted.
 */
export function shouldLockOnReturn(settings: LockSettings, leftAt: number | null, now: number): boolean {
  if (!settings.enabled || leftAt === null) return false;
  const away = now - leftAt;
  return away < 0 || away >= settings.graceSec * 1000;
}

export type AuthOutcome =
  /** Let the user in. */
  | { kind: 'unlocked' }
  /** Stay locked and offer to try again. */
  | { kind: 'retry'; message: string }
  /** The phone has no screen lock, so there is nothing to ask. Let the user in and say why. */
  | { kind: 'unavailable'; message: string };

/**
 * What to do with the result of the phone's own prompt.
 * `context` only changes the wording: opening the app, or confirming before App lock is switched on.
 */
export function authOutcome(result: { success: boolean; error?: string }, context: 'unlock' | 'enable' = 'unlock'): AuthOutcome {
  if (result.success) return { kind: 'unlocked' };
  switch (result.error) {
    case 'not_enrolled':
    case 'passcode_not_set':
    case 'not_available':
      return { kind: 'unavailable', message: context === 'enable' ? "App lock needs a fingerprint, face or PIN. Set one up in your phone's settings first." : 'This phone has no screen lock set up, so RE:SET could not ask for one.' };
    case 'lockout':
      return { kind: 'retry', message: 'Too many wrong tries. Wait a little, or unlock your phone with its PIN, then try again.' };
    case 'user_cancel':
    case 'system_cancel':
    case 'app_cancel':
      return { kind: 'retry', message: context === 'enable' ? 'App lock was not turned on. Confirm with your fingerprint, face or PIN to switch it on.' : 'Still locked. Tap Unlock when you are ready.' };
    default:
      return { kind: 'retry', message: context === 'enable' ? 'That did not work, so App lock is still off. Please try again.' : 'That did not work. Please try again.' };
  }
}
