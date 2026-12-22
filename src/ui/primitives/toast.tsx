import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { useReducedMotion } from '../reduced-motion';

import { Text } from './text';

type Shown = { message: string; action?: { label: string; onPress: () => void } };

const useToast = create<{ shown: Shown | null }>(() => ({ shown: null }));

/** How long it stays: long enough to read and tap. */
const STAY = 4000;

/** Says something happened, in a pill at the bottom of whatever screen you're on. */
export function toast(message: string, action?: Shown['action']) {
  useToast.setState({ shown: { message, action } });
  AccessibilityInfo.announceForAccessibility(message);
}

/** Draws the toast over every screen: mounted once, at the root. `above`: clear of the tab bar. */
export function ToastHost({ above }: { above: number }) {
  const shown = useToast((s) => s.shown);
  return shown ? <Pill key={shown.message} shown={shown} above={above} /> : null;
}

function Pill({ shown, above }: { shown: Shown; above: number }) {
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const to = (toValue: number) =>
      Animated.timing(progress, { toValue, duration: 220, useNativeDriver: true });
    to(1).start();
    const leave = setTimeout(
      () =>
        to(0).start(() => {
          // Unless another toast came meanwhile.
          useToast.setState((s) => (s.shown === shown ? { shown: null } : s));
        }),
      STAY,
    );
    return () => clearTimeout(leave);
  }, [progress, shown]);

  const { message, action } = shown;
  return (
    <Animated.View
      pointerEvents="box-none"
      className="absolute inset-x-5 items-center"
      style={{
        bottom: insets.bottom + above,
        opacity: progress,
        transform: [
          {
            translateY: still
              ? 0
              : progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }),
          },
        ],
      }}>
      <View className="min-h-11 flex-row items-center rounded-full border border-surface-subtle bg-surface pl-5 shadow-float">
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
    </Animated.View>
  );
}
