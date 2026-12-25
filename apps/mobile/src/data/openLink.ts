import { Linking } from 'react-native';

/** Opens a web or map address in whatever the phone uses for it. See openLink.web.ts for computers. */
export const openLink = (url: string): void => { void Linking.openURL(url); };
