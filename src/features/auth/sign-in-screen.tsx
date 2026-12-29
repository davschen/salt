import { Stack, useRouter } from 'expo-router';
import { ChevronLeft, X } from 'lucide-react-native';
import { useEffect, useEffectEvent, useState } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorText, logEvent, useMe } from '@/data';
import { LineField, OFFLINE, offline, tooSoon, WRONG } from '@/lib/email-code';
import { Sentences } from '@/lib/sentences';
import { Button, NativeIconButton, Text } from '@/ui';

import { Agree } from './agree';

/** Titles break by meaning, never with one word alone on the last line (owner, 2026-12-25). */
const TITLE = {
  email: 'What’s\nyour email?',
  code: 'Check\nyour email',
  name: 'What should\nwe call you?',
};
const GO = { email: 'Continue', code: 'Continue', name: 'Start cooking' };

/**
 * One way in for everyone, new or back again: your email, the code we send, and only for somebody who
 * hasn't given one yet, a name. Closed before that, the app asks for it again (`AskName`).
 */
export function SignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const small = useWindowDimensions().height < 700;
  const { sendCode, codeLength, verifyCode, updateProfile, signedIn, named } = useMe();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  /** Where the last code went. */
  const [sentTo, setSentTo] = useState('');
  const [asksCode, setAsksCode] = useState(false);
  /** The code was right, now or before the app was closed. */
  const [known, setKnown] = useState(signedIn && !named);
  /** They were asked for a name: it's their first time. */
  const [fresh, setFresh] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const step = known && signedIn && !named ? 'name' : asksCode ? 'code' : 'email';

  const done = known && signedIn && named;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  /** New here, and subscribed already: they paid on a creator's web page. That's where they land, not on Home. */
  const leave = useEffectEvent(() => {
    const [creator] = useMe.getState().subscriptions;
    if (fresh && creator) router.replace(`/creator/${creator}`);
    else goBack();
  });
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
      () => WRONG,
    );
  const typed = (value: string) => {
    const digits = value.replace(/\D/g, '');
    setCode(digits);
    setNote('');
    if (digits.length === codeLength && digits !== code && !busy) void check(digits);
  };

  const missing = {
    email: /\S@\S/.test(to) ? '' : 'Add your email first',
    code: code.length < 6 ? 'Add the code from your email' : '',
    name: name.trim() ? '' : 'Add your name first',
  }[step];
  const submit = () => {
    if (step === 'email') return send();
    if (step === 'code') return check(code);
    setFresh(true);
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

        {/* On a small phone the keyboard leaves less room than the form takes: then it scrolls. */}
        <ScrollView
          className="-mx-5 flex-1"
          contentContainerClassName={small ? 'px-5 pt-3' : 'px-5 pt-7'}
          alwaysBounceVertical={false}
          keyboardShouldPersistTaps="handled">
          <Text variant="title" numberOfLines={2} adjustsFontSizeToFit accessibilityRole="header">
            {TITLE[step]}
          </Text>
          <View className={small ? 'pt-2 pb-5' : 'pt-3 pb-7'}>
            <Sentences tone="muted">
              {step === 'email'
                ? ['We’ll email you a code.', 'No password.']
                : step === 'code'
                  ? [`We sent a code to ${sentTo}.`]
                  : ['Shown on your comments and recipes.', 'You can change it anytime.']}
            </Sentences>
          </View>
          {step === 'email' ? (
            <LineField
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
            <LineField
              key="code"
              label="Code"
              value={code}
              onChangeText={typed}
              placeholder="From your email"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              // They're longer after many wrong guesses at an address (functions/code).
              maxLength={10}
            />
          ) : (
            <LineField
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
        </ScrollView>

        <View className="h-2" />
        <Button
          size="lg"
          label={GO[step]}
          disabled={Boolean(missing)}
          // Right, and still being read who you are.
          loading={busy || (known && !signedIn)}
          onPressDisabled={() => setNote(missing)}
          onPress={() => void submit()}
        />
        {step === 'email' ? <Agree /> : null}
      </View>
    </KeyboardAvoidingView>
  );
}
