import { useEffect, useEffectEvent, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorText, logEvent, useMe } from '@/data';
import { LineField, OFFLINE, offline, tooSoon, WRONG } from '@/lib/email-code';
import { Sentences } from '@/lib/sentences';
import { Button, Text } from '@/ui';

/** Before their payouts and their bank: a new sign-in code, as on the way in. It's sent as this opens. */
export function AskCode({ email, onDone }: { email: string; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { sendCode, codeLength, verifyCode } = useMe();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const failed = (e: unknown, why: string) => {
    logEvent('error', 'payouts', errorText(e));
    setNote(offline(e) ? OFFLINE : why);
  };
  const send = useEffectEvent(() => {
    sendCode(email).catch((e: unknown) => {
      // Back and in again within a minute: the last one still works.
      if (!tooSoon(e)) failed(e, 'We couldn’t send a code. Try again');
    });
  });
  useEffect(() => send(), []);

  const again = async () => {
    setBusy(true);
    setNote('');
    try {
      await sendCode(email);
      setCode('');
      setNote('We sent a new one');
    } catch (e) {
      failed(
        e,
        tooSoon(e)
          ? 'You can get a new code in a minute'
          : 'We couldn’t send a new code. Try again',
      );
    }
    setBusy(false);
  };
  const check = async (digits: string) => {
    setBusy(true);
    setNote('');
    try {
      await verifyCode(email, digits);
      onDone();
    } catch (e) {
      failed(e, WRONG);
      setBusy(false);
    }
  };
  const typed = (value: string) => {
    const digits = value.replace(/\D/g, '');
    setCode(digits);
    setNote('');
    if (digits.length === codeLength && digits !== code && !busy) void check(digits);
  };
  const missing = code.length < 6;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      // It starts under the header.
      keyboardVerticalOffset={insets.top + 44}
      className="flex-1 bg-background">
      <View className="flex-1" style={{ paddingBottom: insets.bottom + 16 }}>
        {/* Under a header and over the keyboard there's little room on a small phone. */}
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-5 pt-5"
          keyboardShouldPersistTaps="handled">
          <Text variant="heading" accessibilityRole="header">
            Check your email
          </Text>
          <View className="pt-2 pb-5">
            <Sentences tone="muted">
              {[`We sent a code to ${email}.`, 'It keeps your bank safe.']}
            </Sentences>
          </View>
          <LineField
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
          {note ? (
            <View accessibilityLiveRegion="polite" className="pt-3.5">
              <Sentences variant="label">{note.split(/(?<=\.) /)}</Sentences>
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void again()}
            className="min-h-11 justify-center self-start">
            <Text variant="caption" tone="muted" className="underline">
              Send a new code
            </Text>
          </Pressable>
        </ScrollView>
        <View className="px-5 pt-2">
          <Button
            size="lg"
            label="Continue"
            disabled={missing}
            loading={busy}
            onPressDisabled={() => setNote('Add the code from your email')}
            onPress={() => void check(code)}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
