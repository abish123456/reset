import { DOING } from '@reset/core';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';
import { Button, Overline } from './ui';

/** A box for a line of feedback after something is done. Skip closes it. */
export function QuickAsk() {
  const store = useStore();
  const [text, setText] = useState('');
  const asking = store.asking;
  // Mounted only while asking, so it opens above any sheet that is still closing.
  if (!asking) return null;

  const close = (said: string) => { setText(''); void store.answerAsk(said); };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => close(text)}>
      {/* Tapping away keeps anything already typed. */}
      <Pressable style={s.scrim} onPress={() => close(text)} accessibilityLabel="Close feedback" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.sheet}>
          <Overline>{`While ${DOING[asking]}`}</Overline>
          <Text style={s.title} accessibilityRole="header">Any feedback?</Text>
          <TextInput
            value={text} onChangeText={setText} placeholder="What was hard, missing or good" placeholderTextColor={color.text2} style={s.input}
            returnKeyType="done" onSubmitEditing={() => close(text)} maxLength={500} accessibilityLabel="Your feedback"
          />
          <View style={s.row}>
            <View style={{ flex: 1 }}><Button kind="soft" label="Skip" onPress={() => close('')} /></View>
            <View style={{ flex: 1 }}><Button label="Save" onPress={() => close(text)} disabled={!text.trim()} /></View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: color.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, gap: space.md, paddingBottom: 32, maxWidth: 560, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', gap: space.sm },
  title: { fontSize: font.body + 6, fontWeight: '700', color: color.text },
  input: { fontSize: 17, color: color.text, backgroundColor: color.surface, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, paddingHorizontal: 14, paddingVertical: 14 },
});
