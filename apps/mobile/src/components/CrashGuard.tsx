import { localDay, problemReport } from '@reset/core';
import { Component, Fragment, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { about, listCrashes, noteCrash } from '../data/crashes';
import { shareText } from '../data/share';
import { color, font, space } from '../theme';
import { Button } from './ui';

/** Shares only what went wrong, for when the Send feedback screen cannot be reached. */
export function SendProblem() {
  const [note, setNote] = useState<string | null>(null);
  const send = async () => {
    const out = await shareText(problemReport(listCrashes(), localDay(new Date()), about()));
    setNote(out === 'copied' ? 'Copied. Paste it into WhatsApp or an email.' : out === 'failed' ? 'Could not open sharing.' : null);
  };
  return (
    <>
      <Button label="Send details" kind="soft" onPress={send} />
      {note ? <Text style={s.body}>{note}</Text> : null}
    </>
  );
}

/** A screen that fails to draw shows this in place of closing the app. */
export class CrashGuard extends Component<{ children: ReactNode }, { failed: boolean; tries: number }> {
  state = { failed: false, tries: 0 };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    noteCrash(error);
  }

  render() {
    if (!this.state.failed) return <Fragment key={this.state.tries}>{this.props.children}</Fragment>;
    return (
      <View style={s.page}>
        <Text style={s.title} accessibilityRole="header">Something went wrong</Text>
        <Text style={s.body}>What you saved is still on this device.</Text>
        <Button label="Try again" onPress={() => this.setState((now) => ({ failed: false, tries: now.tries + 1 }))} />
        <SendProblem />
      </View>
    );
  }
}

const s = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', gap: space.md, padding: space.xl, backgroundColor: color.bg, width: '100%', maxWidth: 480, alignSelf: 'center' },
  title: { fontSize: font.title, fontWeight: '700', color: color.text, textAlign: 'center' },
  body: { fontSize: font.body, color: color.text2, textAlign: 'center' },
});
