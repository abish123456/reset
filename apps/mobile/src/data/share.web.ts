import type { Shared } from './share';

/** The computer's share menu where there is one, otherwise the text is copied. */
export async function shareText(message: string): Promise<Shared> {
  if (navigator.share) {
    try {
      await navigator.share({ text: message });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(message);
    return 'copied';
  } catch {
    return 'failed';
  }
}
