import { Stack, useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Gone, useOnline } from '@/data';
import { dropAll } from './recipe-layer';
import { Button, NativeIconButton, Text } from '@/ui';

type Asked = {
  error: Error | null;
  failureReason: Error | null;
  failureCount: number;
  refetch: () => unknown;
};

/**
 * In place of a recipe or page there's nothing of yet: `loading` at first, then that it's gone or that there's no
 * connection, each with what to do. `close`: the ✕ of a screen without the system's back button, there from the first moment.
 */
export function NotHere({
  what,
  asked,
  loading,
  close,
  dark,
}: {
  what: 'recipe' | 'page';
  /** Leave out when it's sure that there's nothing. */
  asked?: Asked;
  loading?: ReactNode;
  close?: () => void;
  dark?: boolean;
}) {
  const router = useRouter();
  const home = () => {
    dropAll();
    router.dismissTo('/');
  };
  const insets = useSafeAreaInsets();
  const gone = !asked || asked.error instanceof Gone || asked.failureReason instanceof Gone;
  const offline = useOnline((s) => s.offline);
  // It goes on trying: once can be bad luck, twice you should know.
  const cut = !gone && (offline || asked.error !== null || asked.failureCount > 1);
  return (
    <View className="flex-1 bg-background">
      {gone || cut ? (
        <View
          accessibilityLiveRegion="polite"
          className="flex-1 items-center justify-center gap-4 px-8">
          <Text variant="subheading" className="text-center">
            {gone ? `This ${what} isn’t here anymore` : 'No connection'}
          </Text>
          {gone ? (
            <Button label="Go to Home" variant="secondary" onPress={home} />
          ) : (
            <Button label="Try again" variant="secondary" onPress={() => void asked.refetch()} />
          )}
        </View>
      ) : (
        loading
      )}
      {close ? (
        <View className="absolute left-5" style={{ top: insets.top + 12 }}>
          <NativeIconButton symbol="xmark" icon={X} label="Close" dark={dark} onPress={close} />
        </View>
      ) : null}
    </View>
  );
}

/** An address the app doesn't know. */
export function UnknownPage() {
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <NotHere
        what="page"
        close={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
    </>
  );
}
