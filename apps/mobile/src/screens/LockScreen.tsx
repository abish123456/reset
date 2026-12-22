import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Icon } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

/** Covers the whole app while locked. Nothing behind it is rendered, so nothing can show through. */
export function LockScreen() {
  const store = useStore();
  const [note, setNote] = useState<string | null>(null);
  const busy = useRef(false);

  const unlock = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const out = await store.unlock();
      if (out.kind === 'retry') setNote(out.message);
    } finally {
      busy.current = false;
    }
  };

  // Ask once as soon as the screen appears. After that it waits for a tap, so a cancel is not met with another prompt.
  useEffect(() => { void unlock(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={s.page}>
      <View style={s.badge}><Icon name="lock" size={28} tint="#fff" /></View>
      <Text style={s.title} accessibilityRole="header">RE:SET is locked</Text>
      <Text style={s.sub}>Use your fingerprint, face or phone PIN to open it.</Text>
      {note ? <Text accessibilityLiveRegion="polite" style={s.note}>{note}</Text> : null}
      <View style={{ alignSelf: 'stretch', marginTop: space.lg }}>
        <Button label="Unlock" icon="unlock" onPress={unlock} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md, maxWidth: 420, width: '100%', alignSelf: 'center' },
  badge: { width: 64, height: 64, borderRadius: radius.xl, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '700', color: color.text, marginTop: space.sm },
  sub: { fontSize: font.body, color: color.text2, textAlign: 'center' },
  note: { fontSize: font.small, color: color.text2, textAlign: 'center' },
});
