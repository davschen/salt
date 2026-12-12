import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { useMe } from '@/data';
import { Button, Divider, IconButton, Text } from '@/ui';

/**
 * Sign-in modal: name and email fields with full-width dividers, a Continue button that says
 * what's missing when tapped while disabled, and a sample note. No account is created yet.
 */
export function SignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const signIn = useMe((m) => m.signIn);
  const placeholder = useCSSVariable('--color-text-subtle') as string | undefined;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [shown, setShown] = useState('');

  const reason = !name.trim()
    ? 'Add your name first'
    : !email.includes('@')
      ? 'Add your email first'
      : '';

  const submit = () => {
    signIn(name);
    router.back();
  };

  const input = 'font-body text-body text-text';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background px-5"
      style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }}>
      <View className="items-end">
        <IconButton icon={X} label="Close" variant="secondary" onPress={() => router.back()} />
      </View>

      <View className="flex-1 gap-3 pt-8">
        <Text variant="display">Join salt</Text>
        <Text tone="muted">{"Save recipes, follow creators and cook along. It's free."}</Text>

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
      </View>

      <View className="gap-2">
        {shown ? (
          <Text variant="label" tone="muted" className="text-center">
            {shown}
          </Text>
        ) : null}
        <Button
          size="lg"
          label="Continue"
          disabled={Boolean(reason)}
          onPressDisabled={() => setShown(reason)}
          onPress={submit}
        />
        <Text variant="caption" tone="subtle" className="text-center">
          Sample: no account is created yet.
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}
