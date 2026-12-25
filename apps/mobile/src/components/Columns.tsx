import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { space } from '../theme';

/** From this width there is room for two columns beside the side menu. */
const TWO_FROM = 1100;

/** How wide a screen's content may grow. Spread into its content style. */
export function useContentWidth(): { maxWidth: number } {
  return { maxWidth: useWindowDimensions().width >= TWO_FROM ? 1040 : 720 };
}

/** One column on a phone, `main` then `side`. Side by side on a wide window. */
export function Columns({ main, side }: { main: ReactNode; side: ReactNode }) {
  if (useWindowDimensions().width < TWO_FROM) return <>{main}{side}</>;
  return (
    <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
      <View style={{ flex: 1, gap: space.md }}>{main}</View>
      <View style={{ flex: 1, gap: space.md }}>{side}</View>
    </View>
  );
}
