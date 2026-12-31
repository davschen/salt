import { AccessibilityInfo, Pressable, View } from 'react-native';
import { create } from 'zustand';

import { Floating, useFloatShadow } from './floating';
import { Text } from './text';

type Shown = {
  id: number;
  message: string;
  action?: { label: string; onPress: () => void };
  stays?: boolean;
};

const useToast = create<{ shown: Shown | null }>(() => ({ shown: null }));
let last = 0;

/** How long it stays: long enough to read and tap. */
const STAY = 4000;

/**
 * Says something happened, in a pill at the bottom of whatever screen you're on. One at a time. `stays`: until
 * it's dragged away, another comes, or what's returned takes it away.
 */
export function toast(message: string, action?: Shown['action'], stays?: boolean) {
  const id = ++last;
  useToast.setState({ shown: { id, message, action, stays } });
  AccessibilityInfo.announceForAccessibility(message);
  return () => useToast.setState((s) => (s.shown?.id === id ? { shown: null } : s));
}

/**
 * Draws the toast over every screen: mounted once, at the root (and in cook mode, which covers it).
 * `above`: where its lower edge goes, from the bottom of the screen: 12 over what's there.
 */
export function ToastHost({ above }: { above: number }) {
  const shown = useToast((s) => s.shown);
  const shadow = useFloatShadow();
  const away = () => useToast.setState((s) => (s.shown === shown ? { shown: null } : s));
  return (
    <Floating
      item={shown}
      id={shown && String(shown.id)}
      bottom={above}
      stay={shown?.stays ? undefined : STAY}
      onAway={away}
      className="items-center">
      {({ message, action }) => (
        <View
          className="min-h-11 flex-row items-center rounded-full border border-surface-subtle bg-surface pl-5"
          style={shadow}>
          <Text variant="label" className={`shrink py-2.5 ${action ? '' : 'pr-5'}`}>
            {message}
          </Text>
          {action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={action.label}
              onPress={() => {
                useToast.setState({ shown: null });
                action.onPress();
              }}
              className="min-h-11 justify-center pr-5 pl-4">
              <Text variant="label" className="underline">
                {action.label}
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </Floating>
  );
}
