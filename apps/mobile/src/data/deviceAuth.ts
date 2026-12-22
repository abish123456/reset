import * as LocalAuthentication from 'expo-local-authentication';

export interface AuthResult {
  success: boolean;
  error?: string;
}

/** Phones: true when the phone has any screen lock (fingerprint, face, PIN, pattern or passcode). */
export async function supported(): Promise<boolean> {
  try {
    return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
}

/** Shows the phone's own prompt. Biometrics first; the phone's PIN, pattern or passcode is the fallback. */
export async function authenticate(prompt: string): Promise<AuthResult> {
  try {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: prompt, cancelLabel: 'Cancel' });
    return r.success ? { success: true } : { success: false, error: r.error };
  } catch {
    return { success: false, error: 'unknown' };
  }
}
