import { Share } from 'react-native';

export type Shared = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Opens the phone's share menu with this text. See share.web.ts for computers. */
export async function shareText(message: string): Promise<Shared> {
  try {
    const out = await Share.share({ message });
    return out.action === Share.dismissedAction ? 'cancelled' : 'shared';
  } catch {
    return 'failed';
  }
}
