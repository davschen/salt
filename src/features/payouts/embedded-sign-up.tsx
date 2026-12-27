import { X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Modal, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { NativeIconButton, Text } from '@/ui';

import { Checking } from './checking';
import { Connected } from './connect';
import { EmbeddedComponent } from './embedded-component';
import type { StripeSignUpProps } from './stripe-parts';

/**
 * Stripe's sign-up, over everything. Its page is in a window of ours, not in `ConnectAccountOnboarding`'s: that one
 * says nothing when iOS refuses to open it, and stays on the phone, empty, when its page fails (2026-12-27).
 */
export default function EmbeddedSignUp({
  session,
  open,
  onUp,
  onBegun,
  onGone,
  checking,
  onExit,
  onClose,
  onFail,
}: StripeSignUpProps) {
  const insets = useSafeAreaInsets();
  const wait = useCSSVariable('--color-text-muted') as string;
  const [begun, setBegun] = useState(false);
  const callbacks = useMemo(() => ({ onExit, onCloseWebView: onExit }), [onExit]);
  return (
    <Connected session={session} onFail={onFail}>
      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="fullScreen"
        onShow={onUp}
        onDismiss={onGone}
        onRequestClose={onClose}>
        <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
          <View className="h-14 flex-row items-center px-5">
            <NativeIconButton symbol="xmark" icon={X} label="Close" onPress={onClose} />
            <Text variant="subheading" className="flex-1 pr-11 text-center">
              Set up payouts
            </Text>
          </View>
          <View className="flex-1">
            {begun ? null : (
              <ActivityIndicator size="large" color={wait} className="absolute inset-x-0 top-12" />
            )}
            <EmbeddedComponent
              component="account-onboarding"
              callbacks={callbacks}
              // Their page is there; `onLoaderStart` only once it has let them in.
              onPageDidLoad={onBegun}
              onLoaderStart={() => {
                setBegun(true);
                onBegun();
              }}
              onLoadError={({ error }) => onFail(error.message ?? error.type)}
              style={FILL}
            />
            {checking ? <Checking on="background" /> : null}
          </View>
        </View>
      </Modal>
    </Connected>
  );
}
const FILL = { flex: 1 };
