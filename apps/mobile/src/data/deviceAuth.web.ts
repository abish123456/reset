export interface AuthResult {
  success: boolean;
  error?: string;
}

/**
 * The browser has no fingerprint or PIN prompt, so App lock is off here.
 * To try the lock screen while developing, set localStorage 'reset.testAuth' to 'pass', 'cancel', 'wrong' or 'lockout'
 * and the prompt is faked with that result. Without it, nothing changes.
 */
const flag = (): string | null => {
  try { return globalThis.localStorage?.getItem('reset.testAuth') ?? null; } catch { return null; }
};

export async function supported(): Promise<boolean> {
  return flag() !== null;
}

export async function authenticate(_prompt: string): Promise<AuthResult> {
  switch (flag()) {
    case 'pass': return { success: true };
    case 'cancel': return { success: false, error: 'user_cancel' };
    case 'wrong': return { success: false, error: 'authentication_failed' };
    case 'lockout': return { success: false, error: 'lockout' };
    default: return { success: false, error: 'not_available' };
  }
}
