import { Stack, useRouter } from 'expo-router';
import { ChevronLeft, X } from 'lucide-react-native';
import { useEffect, useEffectEvent, useState } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { errorText, logEvent, useMe } from '@/data';
import { Sentences } from '@/lib/sentences';
import { Button, Divider, NativeIconButton, Text } from '@/ui';

/** How long the emailed code is. All of it there, it goes on by itself. */
const CODE = 8;

/** Titles break by meaning, never with one word alone on the last line (owner, 2026-12-25). */
const TITLE = {
  email: 'What’s\nyour email?',
  code: 'Check\nyour email',
  name: 'What should\nwe call you?',
};
const GO = { email: 'Continue', code: 'Continue', name: 'Start cooking' };

const offline = (e: unknown) => /network|fetch/i.test(errorText(e));
const OFFLINE = 'Couldn’t reach Salt. Check your connection and try again';
/** One was sent less than a minute ago. */
const tooSoon = (e: unknown) => /rate_limit/.test((e as { code?: string } | null)?.code ?? '');

/**
 * One way in for everyone, new or back again: your email, the code we send, and only for somebody who
 * hasn't given one yet, a name. Closed before that, the app asks for it again (`AskName`).
 */
export function SignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { sendCode, verifyCode, updateProfile, signedIn, named } = useMe();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  /** Where the last code went. */
  const [sentTo, setSentTo] = useState('');
  const [asksCode, setAsksCode] = useState(false);
  /** The code was right, now or before the app was closed. */
  const [known, setKnown] = useState(signedIn && !named);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const step = known && signedIn && !named ? 'name' : asksCode ? 'code' : 'email';

  const done = known && signedIn && named;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const leave = useEffectEvent(goBack);
  useEffect(() => {
    if (done) leave();
  }, [done]);

  const run = async (work: () => Promise<void>, failed: (e: unknown) => string) => {
    setBusy(true);
    setNote('');
    try {
      await work();
    } catch (e) {
      logEvent('error', 'sign-in', errorText(e));
      setNote(offline(e) ? OFFLINE : failed(e));
    } finally {
      setBusy(false);
    }
  };
  const to = email.trim();
  const send = () =>
    run(
      async () => {
        await sendCode(to).catch((e: unknown) => {
          // Back and on again: that code still works.
          if (!(tooSoon(e) && sentTo === to)) throw e;
        });
        setSentTo(to);
        setCode('');
        setAsksCode(true);
      },
      (e) =>
        tooSoon(e)
          ? 'Wait a minute, then try again'
          : 'We couldn’t send a code. Check the email and try again',
    );
  const again = () =>
    run(
      async () => {
        await sendCode(to);
        setCode('');
        setNote('We sent a new one');
      },
      (e) =>
        tooSoon(e)
          ? 'You can get a new code in a minute'
          : 'We couldn’t send a new code. Try again',
    );
  const check = (digits: string) =>
    run(
      async () => {
        await verifyCode(to, digits);
        setKnown(true);
      },
      () => 'That code is wrong or too old. Check it, or send a new one',
    );
  const typed = (value: string) => {
    const digits = value.replace(/\D/g, '');
    setCode(digits);
    setNote('');
    if (digits.length === CODE && digits !== code && !busy) void check(digits);
  };

  const missing = {
    email: /\S@\S/.test(to) ? '' : 'Add your email first',
    code: code.length < 6 ? 'Add the code from your email' : '',
    name: name.trim() ? '' : 'Add your name first',
  }[step];
  const submit = () => {
    if (step === 'email') return send();
    if (step === 'code') return check(code);
    return run(
      () => updateProfile(name, ''),
      () => 'We couldn’t save your name. Try again',
    );
  };

  const toEmail = () => {
    setAsksCode(false);
    setNote('');
  };
  const back = useEffectEvent(() => {
    if (step === 'email') return false;
    if (step === 'code') toEmail();
    return true;
  });
  useEffect(() => {
    const heard = BackHandler.addEventListener('hardwareBackPress', () => back());
    return () => heard.remove();
  }, []);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background">
      {/* Swiped away it would lose the code you're waiting for, or leave you without a name. */}
      <Stack.Screen options={{ gestureEnabled: step === 'email' }} />
      {/* Padding lives here: with the keyboard closed, the wrapper resets its own bottom padding. */}
      <View
        className="flex-1 px-5"
        style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }}>
        <View className="h-11 items-start">
          {step === 'email' ? (
            <NativeIconButton symbol="xmark" icon={X} label="Close" onPress={goBack} />
          ) : step === 'code' ? (
            <NativeIconButton
              symbol="chevron.left"
              icon={ChevronLeft}
              label="Change email"
              onPress={toEmail}
            />
          ) : null}
        </View>

        <View className="flex-1 pt-7">
          <Text variant="title" numberOfLines={2} adjustsFontSizeToFit accessibilityRole="header">
            {TITLE[step]}
          </Text>
          <View className="pt-3 pb-7">
            <Sentences tone="muted">
              {step === 'email'
                ? ['We’ll email you a code.', 'No password.']
                : step === 'code'
                  ? [`We sent a code to ${sentTo}.`]
                  : ['Shown on your comments and recipes.', 'You can change it anytime.']}
            </Sentences>
          </View>
          {step === 'email' ? (
            <Field
              key="email"
              label="Email"
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                setNote('');
              }}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              onSubmitEditing={() => (missing ? setNote(missing) : void submit())}
            />
          ) : step === 'code' ? (
            <Field
              key="code"
              label="Code"
              value={code}
              onChangeText={typed}
              placeholder="From your email"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={CODE + 2}
            />
          ) : (
            <Field
              key="name"
              label="Name"
              value={name}
              onChangeText={(value) => {
                setName(value);
                setNote('');
              }}
              placeholder="Your name"
              autoComplete="name"
              maxLength={60}
              onSubmitEditing={() => (missing ? setNote(missing) : void submit())}
            />
          )}
          {note ? (
            <View accessibilityLiveRegion="polite" className="pt-3.5">
              <Sentences variant="label">{note.split(/(?<=\.) /)}</Sentences>
            </View>
          ) : null}
          {step === 'code' ? (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void again()}
              className="min-h-11 justify-center self-start">
              <Text variant="caption" tone="muted" className="underline">
                Send a new code
              </Text>
            </Pressable>
          ) : null}
        </View>

        <Button
          size="lg"
          label={GO[step]}
          disabled={Boolean(missing)}
          // Right, and still being read who you are.
          loading={busy || (known && !signedIn)}
          onPressDisabled={() => setNote(missing)}
          onPress={() => void submit()}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

/** One field between two lines, ready to type. */
function Field({ label, ...input }: { label: string } & TextInputProps) {
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  return (
    <View className="-mx-5">
      <Divider />
      <View className="gap-1 px-5 py-3">
        <Text variant="label" tone="muted">
          {label}
        </Text>
        <TextInput
          autoFocus
          accessibilityLabel={label}
          placeholderTextColor={placeholder}
          returnKeyType="go"
          submitBehavior="submit"
          className="font-body text-field text-text"
          {...input}
        />
      </View>
      <Divider />
    </View>
  );
}
