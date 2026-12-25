import { checkCredentials, MIN_PASSWORD, syncLine, type AuthMode, type CredentialErrors } from '@reset/core';
import { useRef, useState, type ElementRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Card, Icon, Overline } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

/** Optional account: sign in, create one, or see who is signed in. The app never needs this to work. */
export function AccountScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const [mode, setMode] = useState<AuthMode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState<CredentialErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checkEmail, setCheckEmail] = useState<string | null>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const pwRef = useRef<ElementRef<typeof TextInput>>(null);

  const closeDelete = () => { setDeleting(false); setConfirmPassword(''); setDeleteError(null); };
  const remove = async () => {
    if (busy) return;
    const google = store.account.status === 'in' && !!store.account.user.googleOnly;
    if (!google && !confirmPassword) { setDeleteError('Enter your password to delete the account.'); return; }
    setBusy(true);
    setDeleteError(null);
    const problem = await store.deleteAccount(google ? null : confirmPassword);
    setBusy(false);
    if (problem) { setDeleteError(problem); return; }
    closeDelete();
    setDeleted(true);
    setMode('signIn');
    setEmail('');
    setPassword('');
  };

  const header = (
    <View style={s.top}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to Settings" style={s.back} hitSlop={8}>
        <Icon name="chevron-left" size={24} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Overline>Settings</Overline>
        <Text style={s.h1} accessibilityRole="header">Account</Text>
      </View>
    </View>
  );

  if (!store.accountConfigured) {
    return (
      <ScrollView style={s.page} contentContainerStyle={s.content}>
        {header}
        <Card><Text style={s.body}>Sign-in is not set up in this build.</Text><Text style={s.small}>Everything in RE:SET works on this device without an account.</Text></Card>
      </ScrollView>
    );
  }

  if (store.account.status === 'in') {
    const user = store.account.user;
    return (
      <ScrollView style={s.page} contentContainerStyle={s.content}>
        {header}
        <Card style={{ gap: space.sm }}>
          <Text style={s.small}>Signed in as</Text>
          <Text style={s.strong} selectable>{user.email}</Text>
        </Card>
        {store.syncStatus.state === 'other-account' ? (
          <Card tone="warn" style={{ gap: space.sm }}>
            <Text style={s.strong} accessibilityRole="header">This phone has data from another account</Text>
            <Text style={s.body}>It was last synced with {store.syncStatus.ownerEmail}. Nothing has been sent or received.</Text>
            <Text style={s.small}>If it is yours, you can add it to {user.email}. If it is someone else's, sign out.</Text>
            <Button label="Add this data to my account" onPress={() => void store.addPhoneDataToAccount()} />
          </Card>
        ) : (
          <Card style={{ gap: space.sm }}>
            <Text style={s.small}>Sync</Text>
            <Text style={s.strong} accessibilityLiveRegion="polite">{store.syncPaused ? 'Sync is paused on this device' : syncLine(store.syncStatus, new Date())}</Text>
            <Text style={s.small}>Tasks, focus time, spending and daily notes are kept with your account. App lock and reminder settings stay on each device.</Text>
            {store.syncPaused
              ? <Button label="Turn sync back on" kind="soft" onPress={() => void store.setSyncPaused(false)} />
              : <Button label="Sync now" kind="soft" disabled={store.syncStatus.state === 'syncing'} onPress={() => void store.syncNow()} />}
          </Card>
        )}
        <Button
          label={busy ? 'Signing out…' : 'Sign out'} kind="soft" disabled={busy}
          onPress={async () => { setBusy(true); closeDelete(); setSignOutError(null); const err = await store.signOut(); setBusy(false); if (err) setSignOutError(err); }}
        />
        {signOutError ? <Text accessibilityLiveRegion="polite" style={s.error}>{signOutError}</Text> : null}
        <Text style={[s.small, { textAlign: 'center' }]}>Signing out keeps everything on this device.</Text>
        {deleting ? (
          <Card tone="warn" style={{ gap: space.sm }}>
            <Text style={s.strong} accessibilityRole="header">Delete your account?</Text>
            <Text style={s.body}>This removes your account and the copy of your data kept with it. It cannot be undone.</Text>
            <Text style={s.small}>What is on this device stays here.</Text>
            {user.googleOnly ? null : (
              <TextInput
                value={confirmPassword} onChangeText={(v) => { setConfirmPassword(v); setDeleteError(null); }}
                placeholder="Your password" placeholderTextColor={color.text2} style={s.input}
                secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="password" textContentType="password"
                returnKeyType="done" onSubmitEditing={remove} accessibilityLabel="Password to delete the account"
              />
            )}
            {deleteError ? <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={s.error}>{deleteError}</Text> : null}
            <Button label={busy ? 'Deleting…' : user.googleOnly ? 'Confirm with Google and delete' : 'Delete my account'} disabled={busy} onPress={remove} />
            <Button label="Keep my account" kind="soft" disabled={busy} onPress={closeDelete} />
          </Card>
        ) : (
          <Pressable onPress={() => setDeleting(true)} accessibilityRole="button" accessibilityLabel="Delete account" style={s.link} hitSlop={8}>
            <Text style={s.linkText}>Delete account</Text>
          </Pressable>
        )}
      </ScrollView>
    );
  }

  if (checkEmail) {
    return (
      <ScrollView style={s.page} contentContainerStyle={s.content}>
        {header}
        <Card style={{ gap: space.sm }}>
          <Text style={s.strong} accessibilityRole="header">Check your email</Text>
          <Text style={s.body}>We sent a link to {checkEmail}. Open it to confirm, then come back here and sign in.</Text>
          <Text style={s.small}>It can take a minute. Look in spam if it does not show up.</Text>
        </Card>
        <Button label="I have confirmed, sign in" onPress={() => { setMode('signIn'); setEmail(checkEmail); setPassword(''); setCheckEmail(null); setFormError(null); setErrors({}); }} />
        <Pressable onPress={() => { setCheckEmail(null); setFormError(null); }} accessibilityRole="button" accessibilityLabel="Use a different email" style={s.link} hitSlop={8}>
          <Text style={s.linkText}>Use a different email</Text>
        </Pressable>
      </ScrollView>
    );
  }

  const signUp = mode === 'signUp';
  const submit = async () => {
    if (busy) return;
    setFormError(null);
    setDeleted(false);
    const problems = checkCredentials(email, password, mode);
    setErrors(problems);
    if (problems.email || problems.password) return;
    setBusy(true);
    try {
      if (signUp) {
        const r = await store.signUp(email, password);
        if (r.kind === 'error') setFormError(r.message);
        else if (r.kind === 'confirmEmail') { setCheckEmail(r.email); setPassword(''); }
      } else {
        const r = await store.signIn(email, password);
        if (r.kind === 'error') setFormError(r.message);
      }
    } finally {
      setBusy(false);
    }
  };
  const withGoogle = async () => {
    if (busy) return;
    setFormError(null);
    setDeleted(false);
    setBusy(true);
    try {
      const r = await store.signInWithGoogle();
      if (r.kind === 'error') setFormError(r.message);
    } finally {
      setBusy(false);
    }
  };
  const switchMode = (m: AuthMode) => { setMode(m); setErrors({}); setFormError(null); };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {header}
        {deleted ? <Card><Text accessibilityLiveRegion="polite" style={s.body}>Your account is deleted. What was on this device is still here.</Text></Card> : null}
        <Text style={s.sub}>An account is optional. RE:SET works fully without one. Signing in keeps a copy of your data with your account and syncs it between your devices.</Text>

        <View style={s.tabs} accessibilityRole="tablist">
          {(['signIn', 'signUp'] as const).map((m) => (
            <Pressable key={m} onPress={() => switchMode(m)} accessibilityRole="tab" accessibilityState={{ selected: mode === m }} accessibilityLabel={m === 'signIn' ? 'Sign in' : 'Create account'} style={[s.tab, mode === m && s.tabOn]}>
              <Text style={[s.tabText, mode === m && { color: '#fff' }]}>{m === 'signIn' ? 'Sign in' : 'Create account'}</Text>
            </Pressable>
          ))}
        </View>

        {store.googleAvailable ? (
          <>
            <Button label={busy ? 'Waiting…' : 'Continue with Google'} kind="soft" disabled={busy} onPress={withGoogle} />
            <Text style={[s.small, { textAlign: 'center' }]}>or use your email</Text>
          </>
        ) : Platform.OS === 'web' ? <Text style={s.small}>To sign in with Google, use the phone app.</Text> : null}

        <View style={{ gap: 6 }}>
          <Text style={s.label}>Email</Text>
          <TextInput
            value={email} onChangeText={(v) => { setEmail(v); if (errors.email) setErrors({ ...errors, email: undefined }); }}
            placeholder="you@example.com" placeholderTextColor={color.text2} style={[s.input, errors.email && s.inputBad]}
            keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress"
            returnKeyType="next" onSubmitEditing={() => pwRef.current?.focus()} accessibilityLabel="Email"
          />
          {errors.email ? <Text accessibilityLiveRegion="polite" style={s.error}>{errors.email}</Text> : null}
        </View>

        <View style={{ gap: 6 }}>
          <Text style={s.label}>Password</Text>
          <View style={[s.pwWrap, errors.password && s.inputBad]}>
            <TextInput
              ref={pwRef} value={password} onChangeText={(v) => { setPassword(v); if (errors.password) setErrors({ ...errors, password: undefined }); }}
              placeholder={signUp ? `At least ${MIN_PASSWORD} characters` : 'Your password'} placeholderTextColor={color.text2} style={s.pwInput}
              secureTextEntry={!showPw} autoCapitalize="none" autoCorrect={false} autoComplete={signUp ? 'password-new' : 'password'} textContentType={signUp ? 'newPassword' : 'password'}
              returnKeyType="done" onSubmitEditing={submit} accessibilityLabel="Password"
            />
            <Pressable onPress={() => setShowPw((v) => !v)} accessibilityRole="button" accessibilityLabel={showPw ? 'Hide password' : 'Show password'} style={s.eye} hitSlop={8}>
              <Icon name={showPw ? 'eye-off' : 'eye'} size={20} tint={color.text2} />
            </Pressable>
          </View>
          {errors.password ? <Text accessibilityLiveRegion="polite" style={s.error}>{errors.password}</Text> : null}
        </View>

        {formError ? <Card tone="warn"><Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={s.body}>{formError}</Text></Card> : null}

        <Button label={busy ? (signUp ? 'Creating account…' : 'Signing in…') : signUp ? 'Create account' : 'Sign in'} onPress={submit} disabled={busy} />
        <Text style={[s.small, { textAlign: 'center' }]}>Your email is used only to sign you in.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.md, gap: space.lg, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  h1: { fontSize: 26, fontWeight: '700', color: color.text, letterSpacing: -0.3 },
  sub: { fontSize: font.body, color: color.text2 },
  body: { fontSize: font.body, color: color.text },
  strong: { fontSize: 18, fontWeight: '600', color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  label: { fontSize: font.small, fontWeight: '600', color: color.text },
  tabs: { flexDirection: 'row', gap: space.sm },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: color.muted },
  tabOn: { backgroundColor: color.accent },
  tabText: { fontSize: 14, fontWeight: '600', color: color.text },
  input: { fontSize: 17, color: color.text, backgroundColor: color.surface, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, paddingHorizontal: 14, paddingVertical: 14 },
  inputBad: { borderColor: color.bad },
  pwWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: color.surface, borderRadius: radius.md, borderWidth: 1, borderColor: color.border },
  pwInput: { flex: 1, fontSize: 17, color: color.text, paddingHorizontal: 14, paddingVertical: 14 },
  eye: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  error: { fontSize: font.small, color: '#A83A3A' },
  link: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  linkText: { fontSize: font.body, color: color.text2, textDecorationLine: 'underline' },
});
