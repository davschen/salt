import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useMe } from '@/data';
import { Button, Divider, NativeIconButton, Text } from '@/ui';

/**
 * Sign-in modal, two steps: name and email, then the code we email. Same layout both times:
 * fields between full-width dividers, a button that says what's missing when tapped while
 * disabled. The name is only used when the account is new.
 */
export function SignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const sendCode = useMe((m) => m.sendCode);
  const verifyCode = useMe((m) => m.verifyCode);
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'details' | 'code'>('details');
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState('');

  const reason =
    step === 'code'
      ? code.trim().length < 6
        ? 'Add the code from your email'
        : ''
      : !name.trim()
        ? 'Add your name first'
        : !email.includes('@')
          ? 'Add your email first'
          : '';

  const run = async (work: () => Promise<void>, failed: string) => {
    setBusy(true);
    try {
      await work();
    } catch {
      setShown(failed);
    } finally {
      setBusy(false);
    }
  };
  const submit = () =>
    step === 'details'
      ? run(async () => {
          await sendCode(email, name);
          setStep('code');
        }, "We couldn't send a code. Check the email and try again.")
      : run(async () => {
          await verifyCode(email, code, name);
          router.back();
        }, "That code didn't work. Check it, or go back and send a new one.");

  const input = 'font-body text-field text-text';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background">
      {/* Padding lives here: with the keyboard closed, the wrapper resets its own bottom padding. */}
      <View
        className="flex-1 px-5"
        style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }}>
        <View className="items-start">
          <NativeIconButton symbol="xmark" icon={X} label="Close" onPress={() => router.back()} />
        </View>

        <View className="flex-1 gap-5 pt-8">
          <Text variant="display">Join salt</Text>
          <Text tone="muted">
            {step === 'code'
              ? `We sent a code to ${email.trim()}.`
              : "Save recipes, follow creators and cook along. It's free."}
          </Text>

          {step === 'code' ? (
            <View>
              <Divider />
              <View className="gap-1 py-3">
                <Text variant="label" tone="muted">
                  Code *
                </Text>
                <TextInput
                  value={code}
                  onChangeText={(value) => {
                    setCode(value);
                    setShown('');
                  }}
                  placeholder="From your email"
                  placeholderTextColor={placeholder}
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                  maxLength={10}
                  className={input}
                />
              </View>
              <Divider />
            </View>
          ) : (
            <View>
              <Divider />
              <View className="gap-1 py-3">
                <Text variant="label" tone="muted">
                  Name *
                </Text>
                <TextInput
                  value={name}
                  onChangeText={(value) => {
                    setName(value);
                    setShown('');
                  }}
                  placeholder="What should we call you?"
                  placeholderTextColor={placeholder}
                  autoComplete="name"
                  className={input}
                />
              </View>
              <Divider />
              <View className="gap-1 py-3">
                <Text variant="label" tone="muted">
                  Email *
                </Text>
                <TextInput
                  value={email}
                  onChangeText={(value) => {
                    setEmail(value);
                    setShown('');
                  }}
                  placeholder="you@example.com"
                  placeholderTextColor={placeholder}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  className={input}
                />
              </View>
              <Divider />
            </View>
          )}
        </View>

        <View className="gap-2">
          {shown ? (
            <Text variant="label" tone="muted" className="text-center">
              {shown}
            </Text>
          ) : null}
          <Button
            size="lg"
            label={step === 'code' ? 'Sign in' : 'Continue'}
            disabled={Boolean(reason)}
            loading={busy}
            onPressDisabled={() => setShown(reason)}
            onPress={() => void submit()}
          />
          {step === 'code' ? (
            <Button
              variant="secondary"
              label="Use a different email"
              onPress={() => {
                setStep('details');
                setCode('');
                setShown('');
              }}
            />
          ) : (
            <Text variant="caption" tone="subtle" className="text-center">
              {"We'll email you a code. No password."}
            </Text>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
